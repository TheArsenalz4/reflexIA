import type { SensitiveDataDetection, SensitiveWord } from '../models/sensitiveData';

interface DetectionRule {
  category: SensitiveWord['category'];
  expression: RegExp;
  group?: number;
}

const RULES: DetectionRule[] = [
  { category: 'other_pii', expression: /\b\d{1,2}(?:\.?\d{3}){2}-[\dkK]\b/gu },
  { category: 'other_pii', expression: /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/gu },
  { category: 'other_pii', expression: /\b(?:\+?56[\s.-]?)?9(?:[\s.-]?\d){8}\b/gu },
  {
    category: 'student_name',
    expression:
      /\b(?:[eE]studiante|[aA]lumno|[aA]lumna)(?:\s+(?:llamado|llamada|de nombre))?\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})\b/gu,
    group: 1,
  },
  {
    category: 'teacher_name',
    expression:
      /\b(?:[pP]rofesor|[pP]rofesora|[dD]ocente|[dD]irector|[dD]irectora)(?:\s+[gG]u[ií]a)?(?:\s+(?:llamado|llamada|de nombre))?\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})\b/gu,
    group: 1,
  },
  {
    category: 'school_name',
    expression:
      /\b(?:[cC]olegio|[eE]scuela|[lL]iceo|[jJ]ardín|[jJ]ardin|[eE]stablecimiento)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+(?:(?:[dD]e|[dD]el|[lL]a|[lL]as|[lL]os|[yY])\s+)?[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,3})\b/gu,
    group: 1,
  },
];

export const localSensitiveDataService = {
  async detectSensitiveData(text: string, signal?: AbortSignal): Promise<SensitiveDataDetection> {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const detectedWords: SensitiveWord[] = [];
    for (const rule of RULES) {
      const expression = new RegExp(rule.expression.source, rule.expression.flags);
      let match: RegExpExecArray | null;
      while ((match = expression.exec(text)) !== null) {
        const word = rule.group ? match[rule.group] : match[0];
        const offset = rule.group ? match[0].indexOf(word) : 0;
        detectedWords.push({
          word,
          startIndex: match.index + offset,
          endIndex: match.index + offset + word.length,
          category: rule.category,
        });
      }
    }

    detectedWords.sort((left, right) =>
      left.startIndex - right.startIndex || right.endIndex - left.endIndex,
    );
    const nonOverlapping = detectedWords.filter(
      (word, index, words) =>
        index === 0 || word.startIndex >= words[index - 1].endIndex,
    );
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    return {
      originalText: text,
      detectedWords: nonOverlapping,
      hasSensitiveData: nonOverlapping.length > 0,
    };
  },
};
