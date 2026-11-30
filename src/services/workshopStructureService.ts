/**
 * @module services/workshopStructureService
 *
 * Estructura configurable de los talleres (HU-09).
 *
 * El backend todavía no la guarda (tarea B-9), así que siempre se usa la
 * plantilla por defecto. La pantalla del docente está oculta: no tiene ruta
 * ni enlace en el menú hasta que exista dónde guardar sus cambios.
 */

import {
  createDefaultWorkshopConfiguration,
  isWorkshopId,
  toStudentWorkshopConfiguration,
  type WorkshopId,
  type WorkshopStudentConfiguration,
  type WorkshopStructureConfiguration,
} from '../models/workshopStructure';

/** Aviso al intentar guardar mientras el backend no tenga dónde hacerlo. */
const NOT_AVAILABLE_MESSAGE =
  'Todavía no se puede guardar la estructura de los talleres: falta en el servidor (B-9).';

function requireWorkshopId(workshopId: string): asserts workshopId is WorkshopId {
  if (!isWorkshopId(workshopId)) {
    throw new Error(`El identificador de taller "${workshopId}" no es válido.`);
  }
}

export const workshopStructureService = {
  /** Configuración completa que vería el docente: la plantilla por defecto. */
  async fetchConfiguration(workshopId: string): Promise<WorkshopStructureConfiguration> {
    requireWorkshopId(workshopId);
    return createDefaultWorkshopConfiguration(workshopId);
  },

  /** Plantilla del taller que usa el estudiante, sin la pauta de respuestas. */
  async fetchStudentConfiguration(workshopId: string): Promise<WorkshopStudentConfiguration> {
    requireWorkshopId(workshopId);
    return toStudentWorkshopConfiguration(createDefaultWorkshopConfiguration(workshopId));
  },

  /** Rechaza siempre: así no se simula un guardado que se perdería. */
  async saveConfiguration(
    _configuration: WorkshopStructureConfiguration,
  ): Promise<WorkshopStructureConfiguration> {
    throw new Error(NOT_AVAILABLE_MESSAGE);
  },

  /** Rechaza siempre, igual que `saveConfiguration`. */
  async resetConfiguration(_workshopId: string): Promise<WorkshopStructureConfiguration> {
    throw new Error(NOT_AVAILABLE_MESSAGE);
  },
};
