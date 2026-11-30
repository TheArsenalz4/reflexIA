/**
 * @module services/innovationService
 *
 * Biblioteca de innovaciones pedagógicas (HU-07), contra `/innovaciones/`.
 *
 * El backend usa nombres en español; este archivo los traduce a los del
 * frontend. El autor del caso no se copia: la biblioteca no muestra datos de
 * las personas.
 */

import type { InnovationCase, InnovationCategory } from '../views/innovations/models/innovation';
import { apiRequest } from './apiClient';

/** Caso tal como lo entrega la API (solo los campos que se usan). */
interface ApiInnovation {
  id: number;
  titulo: string;
  categoria: InnovationCategory;
  resumen: string;
  contexto: string;
  desafio: string;
  actuacion: string;
  pasos: { orden: number; texto: string }[];
  impacto_esperado: string;
  etiquetas: string[];
}

function toInnovationCase(item: ApiInnovation): InnovationCase {
  return {
    id: item.id,
    title: item.titulo,
    category: item.categoria,
    summary: item.resumen,
    context: item.contexto,
    challenge: item.desafio,
    action: item.actuacion,
    implementation: [...item.pasos].sort((a, b) => a.orden - b.orden).map((step) => step.texto),
    expectedImpact: item.impacto_esperado,
    tags: item.etiquetas,
  };
}

export const innovationService = {
  /** Casos publicados, en el orden de la API (por categoría y título). */
  async fetchPublished(): Promise<InnovationCase[]> {
    const items = await apiRequest<ApiInnovation[]>('/innovaciones/?publicada=true');
    return items.map(toInnovationCase);
  },
};
