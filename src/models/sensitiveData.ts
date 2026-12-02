/**
 * Tipos para la verificación local de datos sensibles en relatos (HU-05).
 */

export type SensitiveCategory =
  | 'student_name'
  | 'teacher_name'
  | 'school_name'
  | 'other_pii';

export const SENSITIVE_CATEGORY_LABELS: Record<SensitiveCategory, string> = {
  student_name: 'Nombre de alumno',
  teacher_name: 'Nombre de docente',
  school_name: 'Nombre de establecimiento',
  other_pii: 'Otro dato personal',
};

export interface SensitiveWord {
  word: string;
  startIndex: number;
  endIndex: number;
  category: SensitiveCategory;
}

export interface SensitiveDataDetection {
  originalText: string;
  detectedWords: SensitiveWord[];
  hasSensitiveData: boolean;
}
