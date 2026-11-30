/**
 * Tipos y textos fijos de la biblioteca de innovaciones (HU-07).
 *
 * Por ahora la biblioteca solo muestra los ejemplos de
 * `data/innovationExamples.ts`. Publicar trabajos reales necesita que el
 * backend los guarde (tarea B-9).
 */
import type { WorkshopId } from '../../../models/workshopStructure';

/** Un caso de la biblioteca. */
export interface InnovationCase {
  id: string;
  workshopId: WorkshopId;
  /** Nota oficial del trabajo; `null` en los ejemplos. */
  grade: number | null;
  /** true si es un ejemplo ficticio, no el trabajo de un estudiante. */
  isExample: boolean;
  title: string;
  summary: string;
  productType: string;
  work: string;
  tags: string[];
  publishedAt: string;
}

/** Nombre con el que se muestra cada taller. */
export const WORKSHOP_TITLES: Record<WorkshopId, string> = {
  'workshop-1': 'Taller 1 · Identificar',
  'workshop-2': 'Taller 2 · Analizar',
  'workshop-3': 'Taller 3 · Teorizar',
  'workshop-4': 'Taller 4 · Transformar',
};
