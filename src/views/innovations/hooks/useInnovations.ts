import { useCallback, useEffect, useMemo, useState } from 'react';

import { ApiError } from '../../../services/apiClient';
import { innovationService } from '../../../services/innovationService';
import { CATEGORY_LABELS, type InnovationCase, type InnovationCategory } from '../models/innovation';

/** Quita tildes y mayúsculas para que la búsqueda no dependa de ellas. */
function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es');
}

/** Estado de la biblioteca: carga, búsqueda, filtro y caso abierto. */
export function useInnovations() {
  const [innovations, setInnovations] = useState<InnovationCase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** `null` significa "todas las categorías". */
  const [selectedCategory, setSelectedCategory] = useState<InnovationCategory | null>(null);
  const [selectedCase, setSelectedCase] = useState<InnovationCase | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setInnovations(await innovationService.fetchPublished());
    } catch (cause) {
      console.error('No se pudo cargar la biblioteca de innovaciones:', cause);
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'No se pudieron cargar las innovaciones. Inténtalo nuevamente.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Solo las categorías que tienen al menos un caso. */
  const categories = useMemo(
    () => [...new Set(innovations.map((item) => item.category))],
    [innovations],
  );

  /** Casos que cumplen la búsqueda y la categoría a la vez. */
  const filteredCases = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query.trim());
    return innovations.filter((item) => {
      const matchesCategory = !selectedCategory || item.category === selectedCategory;
      const searchableContent = normalizeSearchText([
        item.title,
        CATEGORY_LABELS[item.category],
        item.summary,
        item.context,
        ...item.tags,
      ].join(' '));
      return matchesCategory && (!normalizedQuery || searchableContent.includes(normalizedQuery));
    });
  }, [innovations, query, selectedCategory]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setSelectedCategory(null);
  }, []);

  return {
    categories,
    filteredCases,
    isLoading,
    error,
    isEmpty: !isLoading && error === null && innovations.length === 0,
    query,
    selectedCategory,
    selectedCase,
    setQuery,
    setSelectedCategory,
    setSelectedCase,
    retry: load,
    clearFilters,
  };
}
