/**
 * @module utils/apiSteps
 *
 * Traduce el nombre de una pregunta del taller entre el frontend y la API.
 *
 * Los campos del relato tienen nombre en español en la API (`descripcion`)
 * y en inglés en el frontend (`description`). Las preguntas propias de cada
 * taller (`guiding-N`) se llaman igual en los dos lados.
 */

import type { HintStep, IncidentStep } from '../models/criticalIncident';

/** Nombre en la API de cada campo del relato. */
const API_NAMES: Record<IncidentStep, string> = {
  context: 'contexto',
  description: 'descripcion',
  actors: 'actores',
  relevance: 'relevancia',
};

/** true si la clave es una pregunta propia del taller ("guiding-4"). */
function isGuidingKey(key: string): key is `guiding-${number}` {
  return /^guiding-\d+$/.test(key);
}

/**
 * Pregunta del frontend que corresponde a un `paso` de la API, o null si no
 * es una pregunta conocida.
 */
export function stepFromApi(paso: string): HintStep | null {
  if (isGuidingKey(paso)) return paso;
  const step = (Object.keys(API_NAMES) as IncidentStep[]).find((key) => API_NAMES[key] === paso);
  return step ?? null;
}

/** `paso` de la API que corresponde a una pregunta del frontend. */
export function apiStepFrom(step: HintStep): string {
  return isGuidingKey(step) ? step : API_NAMES[step];
}
