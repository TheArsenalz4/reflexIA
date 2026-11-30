import { useCallback, useMemo, useState } from 'react';

import type { InnovationCase } from '../models/innovation';
import { WORKSHOP_TITLES } from '../models/innovation';
import { innovationExamples } from '../data/innovationExamples';

/** Quita tildes y mayúsculas para que la búsqueda no dependa de ellas. */
function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es');
}

/** Etiquetas de todos los ejemplos, sin repetir y en orden alfabético. */
const tags = [...new Set(innovationExamples.flatMap((example) => example.tags))].sort((a, b) =>
  a.localeCompare(b, 'es'),
);

/** Estado de la biblioteca: búsqueda, filtros y caso abierto. */
export function useInnovations() {
  const [query, setQuery] = useState('');
  const [selectedWorkshop, setSelectedWorkshop] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [selectedCase, setSelectedCase] = useState<InnovationCase | null>(null);

  /** Ejemplos que cumplen la búsqueda y los dos filtros a la vez. */
  const filteredCases = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query.trim());
    return innovationExamples.filter((item) => {
      const matchesWorkshop = !selectedWorkshop || item.workshopId === selectedWorkshop;
      const matchesTag = !selectedTag || item.tags.includes(selectedTag);
      const searchableContent = normalizeSearchText([
        item.title,
        WORKSHOP_TITLES[item.workshopId],
        item.summary,
        item.productType,
        item.work,
        ...item.tags,
      ].join(' '));
      return matchesWorkshop && matchesTag &&
        (!normalizedQuery || searchableContent.includes(normalizedQuery));
    });
  }, [query, selectedTag, selectedWorkshop]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setSelectedWorkshop('');
    setSelectedTag('');
  }, []);

  return {
    filteredCases,
    tags,
    query,
    selectedWorkshop,
    selectedTag,
    selectedCase,
    setQuery,
    setSelectedWorkshop,
    setSelectedTag,
    setSelectedCase,
    clearFilters,
  };
}
