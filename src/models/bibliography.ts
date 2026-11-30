/**
 * @module models/bibliography
 *
 * Bibliografía recomendada por la profesora, copiada sin cambios de su
 * documento "Bibliografía para plataforma" (referencias en formato APA).
 * La usan el marco teórico de cada taller y la pantalla del cuestionario.
 * No editar el contenido sin su visto bueno.
 */

export const BREVIS =
  'Brevis-Yéber, M., Mas-Torelló, O., & Ruiz-Bueno, C. (2022). Práctica docente reflexiva como estrategia para el fomento de las innovaciones en los centros escolares. Logos: Revista de Lingüística, Filosofía y Literatura, 32(2), 269–287. https://doi.org/10.15443/RL3216'
export const DOMINGO =
  'Domingo, Á., & Gómez, M. V. (2014). La práctica reflexiva: Bases, modelos e instrumentos. Narcea.'
export const SCHON =
  'Schön, D. A. (1998). El profesional reflexivo: Cómo piensan los profesionales cuando actúan. Paidós. (Trabajo original publicado en 1983).'
export const PERRENOUD =
  'Perrenoud, P. (2004). Diez nuevas competencias para enseñar. Graó.'
export const COLE =
  'Cole, C., Hinchcliff, E. H., & Carling, R. C. (2022). Reflection as teachers: Our critical developments. Frontiers in Education, 7, 1037280. https://doi.org/10.3389/feduc.2022.1037280'
export const SUPHASRI =
  'Suphasri, P., & Chinokul, S. (2021). Reflective practice in teacher education: Issues, challenges, and considerations. PASAA: Journal of Language Teaching and Learning in Thailand, 62, 236–264. https://eric.ed.gov/?id=EJ1334998'
export const HUMMES =
  'Hummes, V., & Seckel, M. J. (2024). Advancing teacher reflective competence: Integrating lesson study and didactic suitability criteria in training. Frontiers in Education, 9, 1331199. https://doi.org/10.3389/feduc.2024.1331199'
const POLLARD =
  'Pollard, A., Anderson, J., Maddock, M., Swaffield, S., Warin, J., & Warwick, P. (2023). Reflective teaching in schools (6th ed.). Bloomsbury Academic.'
const LARRIVEE =
  'Larrivee, B. (2023). Cultivating reflective practice in teacher education. Routledge.'
const RUSSELL =
  'Russell, T. (2018). Reflective practice and reflective teaching: Revisiting the foundations of teacher learning. En J. Calderhead (Ed.), Teachers\' professional learning (pp. 15–32). Routledge.'
const FARRELL =
  'Farrell, T. S. C. (2023). Reflective practice in language teaching and teacher education. Equinox Publishing.'
const BROOKFIELD =
  'Brookfield, S. (2017). Becoming a critically reflective teacher (2nd ed.). Jossey-Bass.'

/** La bibliografía completa, agrupada por los temas de su documento. */
export const BIBLIOGRAPHY_GROUPS: { title: string; references: string[] }[] = [
  {
    title: 'Fundamentos de la práctica reflexiva',
    references: [BREVIS, DOMINGO, SCHON, PERRENOUD],
  },
  { title: 'Reflexión crítica y desarrollo profesional docente', references: [COLE, SUPHASRI] },
  { title: 'Competencia reflexiva docente y formación inicial', references: [HUMMES, POLLARD] },
  { title: 'Niveles de reflexión y análisis reflexivo', references: [LARRIVEE, RUSSELL] },
  {
    title: 'Instrumentos y metodologías para promover reflexión',
    references: [FARRELL, BROOKFIELD],
  },
]
