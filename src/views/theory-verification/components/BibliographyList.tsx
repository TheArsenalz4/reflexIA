import { BIBLIOGRAPHY_GROUPS } from '../../../models/bibliography'

/** Si la referencia termina en un enlace, lo separa del resto del texto. */
function splitLink(reference: string): { text: string; url: string | null } {
  const match = reference.match(/^(.*?)\s(https?:\/\/\S+)$/)
  return match ? { text: match[1], url: match[2] } : { text: reference, url: null }
}

/**
 * Bibliografía recomendada, para leer antes del cuestionario. Cada tema se
 * despliega por separado, así el botón de comenzar no queda muy abajo.
 */
export default function BibliographyList() {
  return (
    <section
      aria-labelledby="bibliography-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-6 shadow-sm"
    >
      <h2 id="bibliography-heading" className="font-heading text-lg font-semibold text-texto">
        Bibliografía recomendada
      </h2>
      {BIBLIOGRAPHY_GROUPS.map((group) => (
        <details key={group.title} className="rounded-lg border border-border bg-bg px-4 py-3">
          <summary className="cursor-pointer text-base font-medium text-texto">
            {group.title} ({group.references.length})
          </summary>
          <ul className="mt-3 flex list-disc flex-col gap-3 pl-5 text-sm leading-relaxed text-texto/80">
            {group.references.map((reference) => {
              const { text, url } = splitLink(reference)
              return (
                <li key={reference} className="break-words">
                  {text}
                  {url && (
                    <>
                      {' '}
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-primary underline"
                      >
                        {url}
                      </a>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      ))}
    </section>
  )
}
