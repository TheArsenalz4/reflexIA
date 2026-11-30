/**
 * Tipos y textos fijos de la biblioteca de innovaciones (HU-07).
 *
 * Los casos vienen de la API (`/innovaciones/`). Publicar en la biblioteca
 * trabajos reales de estudiantes todavía no existe (tarea B-9).
 */

/** Categorías que maneja el backend. */
export type InnovationCategory = 'teaching' | 'formative' | 'inclusion' | 'community';

/** Nombre con el que se muestra cada categoría. */
export const CATEGORY_LABELS: Record<InnovationCategory, string> = {
  teaching: 'Estrategias de enseñanza',
  formative: 'Evaluación formativa',
  inclusion: 'Inclusión y participación',
  community: 'Vinculación con el entorno',
};

/** Un caso de la biblioteca. */
export interface InnovationCase {
  id: number;
  title: string;
  category: InnovationCategory;
  summary: string;
  context: string;
  challenge: string;
  action: string;
  /** Pasos para adaptar la innovación, ya ordenados. */
  implementation: string[];
  expectedImpact: string;
  tags: string[];
}
