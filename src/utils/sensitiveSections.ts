/**
 * @module utils/sensitiveSections
 *
 * La revisión de datos sensibles muestra todas las respuestas del taller en
 * un solo texto, una pregunta tras otra ("Título:\nrespuesta"). El backend,
 * en cambio, marca cada hallazgo con su posición dentro de **su pregunta**.
 * Estas funciones arman el texto completo y llevan cada hallazgo a su
 * posición en él.
 */

import type {
  FlaggedSection,
  SensitiveFinding,
  SensitiveSection,
  SensitiveWord,
} from '../models/sensitiveData';

/** El texto completo y dónde empieza la respuesta de cada pregunta. */
export interface JoinedSections {
  text: string;
  /** Posición donde empieza cada respuesta dentro de `text`, por clave. */
  starts: Record<string, number>;
}

const SEPARATOR = '\n\n';

/** Une las preguntas en un solo texto: "Título:\nrespuesta", separadas por una línea en blanco. */
export function joinSections(sections: SensitiveSection[]): JoinedSections {
  const starts: Record<string, number> = {};
  let text = '';
  sections.forEach((section, index) => {
    if (index > 0) text += SEPARATOR;
    text += `${section.title}:\n`;
    starts[section.key] = text.length;
    text += section.text;
  });
  return { text, starts };
}

/**
 * Lleva los hallazgos del backend a su posición en el texto completo.
 *
 * Se comprueba que el fragmento esté donde dice el backend; si no (por
 * ejemplo, si cuenta las posiciones distinto), se busca en el texto de esa
 * pregunta, y si tampoco aparece, se descarta. Quedan ordenados y sin
 * superponerse, como los de las reglas locales.
 */
export function placeFindings(
  findings: SensitiveFinding[],
  sections: SensitiveSection[],
  joined: JoinedSections,
): SensitiveWord[] {
  const words = findings.flatMap((finding): SensitiveWord[] => {
    const section = sections.find((item) => item.key === finding.key);
    const base = joined.starts[finding.key];
    if (!section || base === undefined || !finding.word) return [];

    const atPosition =
      section.text.slice(finding.startIndex, finding.endIndex) === finding.word;
    const start = atPosition ? finding.startIndex : section.text.indexOf(finding.word);
    if (start < 0) return [];

    return [{
      word: finding.word,
      startIndex: base + start,
      endIndex: base + start + finding.word.length,
      category: finding.category,
    }];
  });

  words.sort((left, right) => left.startIndex - right.startIndex || right.endIndex - left.endIndex);
  return words.filter((word, index) => index === 0 || word.startIndex >= words[index - 1].endIndex);
}

/**
 * Las preguntas que tienen datos sensibles, cada una con sus datos en
 * posiciones dentro de su propia respuesta. Así la pantalla muestra solo esa
 * parte y no todas las respuestas del taller.
 *
 * `words` vienen con posiciones en el texto completo (`joined`). Un dato
 * fuera de las respuestas (en un título) no se puede mostrar en ninguna.
 */
export function flagSections(
  words: SensitiveWord[],
  sections: SensitiveSection[],
  joined: JoinedSections,
): FlaggedSection[] {
  return sections.flatMap((section) => {
    const start = joined.starts[section.key];
    if (start === undefined) return [];
    const end = start + section.text.length;
    const own = words
      .filter((word) => word.startIndex >= start && word.endIndex <= end)
      .map((word) => ({ ...word, startIndex: word.startIndex - start, endIndex: word.endIndex - start }));
    return own.length > 0 ? [{ key: section.key, title: section.title, text: section.text, words: own }] : [];
  });
}
