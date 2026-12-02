/**
 * @module services/workPacingService
 *
 * Capa de servicio para la Historia de Usuario 6:
 * Regulación del ritmo de trabajo y límites de intentos (RF-06).
 *
 * Responsabilidades:
 * - Leer la configuración de plazos e intentos que fijó el profesor guía.
 * - Guardarla y restablecerla a los valores por defecto.
 *
 * Los talleres se leen y guardan en la API de Django. El ajuste del marco
 * teórico sigue en localStorage porque no tiene endpoint en el backend.
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman
 * a la API directamente; lo hacen a través de este servicio.
 *
 * Los valores originales de cada actividad los resuelve el hook
 * `useWorkPacing`; la API entrega los valores vigentes de los talleres.
 */

import type { PacingValues, WorkPacingConfig } from '../models/workPacing';
import { DEFAULT_WORKSHOP_CONFIG } from '../models/criticalIncident';
import { PACING_LIMITS, THEORY_ACTIVITY_ID } from '../models/workPacing';
import { isValidDateString } from '../utils/workPacingDates';
import { apiRequest } from './apiClient';

const STORAGE_KEY = 'reflexia_work_pacing';
const WORKSHOP_NUMBERS = [1, 2, 3, 4] as const;

interface ApiWorkshop {
  id: number;
  numero: number;
  fecha_limite: string | null;
  intentos_maximos: number;
}

/** Motivo de un error de validación o de persistencia del servicio. */
export type WorkPacingErrorCode =
  | 'invalid-attempts'
  | 'invalid-deadline'
  | 'invalid-activity'
  | 'partial-save'
  | 'local-save';

/** Error de validación del servicio de plazos, con un código que indica qué falló. */
export class WorkPacingError extends Error {
  readonly code: WorkPacingErrorCode;

  constructor(code: WorkPacingErrorCode) {
    super(code);
    this.name = 'WorkPacingError';
    this.code = code;
  }
}

const EMPTY_CONFIG: WorkPacingConfig = { overrides: {}, updatedAt: null };

/** Solo el ajuste del marco teórico carece de un endpoint equivalente. */
function readLocalTheoryConfig(): Pick<WorkPacingConfig, 'overrides' | 'updatedAt'> {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return EMPTY_CONFIG;

  const parsed = JSON.parse(raw) as Partial<WorkPacingConfig>;
  if (!parsed.overrides || typeof parsed.overrides !== 'object') {
    return EMPTY_CONFIG;
  }

  const theory = parsed.overrides[THEORY_ACTIVITY_ID];
  return {
    overrides: theory ? { [THEORY_ACTIVITY_ID]: theory } : {},
    updatedAt: parsed.updatedAt ?? null,
  };
}

function writeLocalTheoryConfig(config: WorkPacingConfig): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        overrides: config.overrides[THEORY_ACTIVITY_ID]
          ? { [THEORY_ACTIVITY_ID]: config.overrides[THEORY_ACTIVITY_ID] }
          : {},
        updatedAt: config.updatedAt,
      }),
    );
  } catch {
    throw new WorkPacingError('local-save');
  }
}

function validateApiWorkshops(workshops: ApiWorkshop[]): void {
  if (!Array.isArray(workshops)) {
    throw new Error('La API devolvió una lista de talleres inválida.');
  }

  const numbers = new Set<number>();
  for (const workshop of workshops) {
    if (
      !Number.isInteger(workshop.id) ||
      !WORKSHOP_NUMBERS.some((number) => number === workshop.numero) ||
      numbers.has(workshop.numero) ||
      (workshop.fecha_limite !== null &&
        (typeof workshop.fecha_limite !== 'string' || !isValidDateString(workshop.fecha_limite))) ||
      !Number.isInteger(workshop.intentos_maximos) ||
      workshop.intentos_maximos < PACING_LIMITS.minAttempts ||
      workshop.intentos_maximos > PACING_LIMITS.maxAttempts
    ) {
      throw new Error('La API devolvió una configuración de talleres inválida.');
    }
    numbers.add(workshop.numero);
  }

  if (WORKSHOP_NUMBERS.some((number) => !numbers.has(number))) {
    throw new Error('La API no devolvió los cuatro talleres configurados.');
  }
}

async function fetchApiWorkshops(): Promise<ApiWorkshop[]> {
  const workshops = await apiRequest<ApiWorkshop[]>('/talleres/');
  validateApiWorkshops(workshops);
  return workshops;
}

function configFromApi(
  workshops: ApiWorkshop[],
  local: Pick<WorkPacingConfig, 'overrides' | 'updatedAt'>,
): WorkPacingConfig {
  const overrides: PacingValues = {
    ...local.overrides,
    ...Object.fromEntries(
      workshops.map((workshop) => [
        `workshop-${workshop.numero}`,
        { deadline: workshop.fecha_limite, maxAttempts: workshop.intentos_maximos },
      ]),
    ),
  };
  return { overrides, updatedAt: local.updatedAt };
}

function workshopNumber(activityId: string): number {
  const match = /^workshop-([1-4])$/.exec(activityId);
  if (!match) throw new WorkPacingError('invalid-activity');
  return Number(match[1]);
}

async function patchWorkshop(workshop: ApiWorkshop, deadline: string | null, maxAttempts: number) {
  return apiRequest<ApiWorkshop>(`/talleres/${workshop.id}/`, {
    method: 'PATCH',
    body: { fecha_limite: deadline, intentos_maximos: maxAttempts },
  });
}

async function applyWorkshopUpdates(
  workshops: ApiWorkshop[],
  updates: Map<number, { deadline: string | null; maxAttempts: number }>,
): Promise<ApiWorkshop[]> {
  const updated = new Map(workshops.map((workshop) => [workshop.numero, workshop]));
  const originals: ApiWorkshop[] = [];

  try {
    for (const [number, pacing] of updates) {
      const current = workshops.find((workshop) => workshop.numero === number);
      if (!current) throw new WorkPacingError('invalid-activity');
      if (
        current.fecha_limite === pacing.deadline &&
        current.intentos_maximos === pacing.maxAttempts
      ) {
        continue;
      }

      originals.push(current);
      const saved = await patchWorkshop(current, pacing.deadline, pacing.maxAttempts);
      updated.set(number, saved);
    }
    const result = [...updated.values()];
    validateApiWorkshops(result);
    return result;
  } catch (error) {
    let rollbackFailed = false;
    for (const original of originals.reverse()) {
      try {
        await patchWorkshop(original, original.fecha_limite, original.intentos_maximos);
      } catch {
        rollbackFailed = true;
      }
    }
    if (rollbackFailed) throw new WorkPacingError('partial-save');
    throw error;
  }
}

function validate(overrides: PacingValues): void {
  for (const [activityId, pacing] of Object.entries(overrides)) {
    const { minAttempts, maxAttempts } = PACING_LIMITS;
    if (
      !Number.isInteger(pacing.maxAttempts) ||
      pacing.maxAttempts < minAttempts ||
      pacing.maxAttempts > maxAttempts
    ) {
      throw new WorkPacingError('invalid-attempts');
    }
    if (pacing.deadline !== null && !isValidDateString(pacing.deadline)) {
      throw new WorkPacingError('invalid-deadline');
    }
    if (activityId !== THEORY_ACTIVITY_ID) workshopNumber(activityId);
  }
}

export const workPacingService = {
  async fetchConfig(): Promise<WorkPacingConfig> {
    const local = readLocalTheoryConfig();
    const workshops = await fetchApiWorkshops();
    return configFromApi(workshops, local);
  },

  async saveConfig(overrides: PacingValues): Promise<WorkPacingConfig> {
    validate(overrides);
    const workshops = await fetchApiWorkshops();
    const updates = new Map<number, { deadline: string | null; maxAttempts: number }>();
    for (const [activityId, pacing] of Object.entries(overrides)) {
      if (activityId !== THEORY_ACTIVITY_ID) updates.set(workshopNumber(activityId), pacing);
    }

    const savedWorkshops = await applyWorkshopUpdates(workshops, updates);
    const local: WorkPacingConfig = {
      overrides,
      updatedAt: new Date().toISOString(),
    };
    writeLocalTheoryConfig(local);
    return configFromApi(savedWorkshops, readLocalTheoryConfig());
  },

  async resetConfig(): Promise<WorkPacingConfig> {
    const workshops = await fetchApiWorkshops();
    const updates = new Map(
      workshops.map((workshop) => [
        workshop.numero,
        { deadline: null, maxAttempts: DEFAULT_WORKSHOP_CONFIG.maxAttemptsPerWorkshop },
      ]),
    );
    const savedWorkshops = await applyWorkshopUpdates(workshops, updates);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      throw new WorkPacingError('local-save');
    }
    return configFromApi(savedWorkshops, EMPTY_CONFIG);
  },
};
