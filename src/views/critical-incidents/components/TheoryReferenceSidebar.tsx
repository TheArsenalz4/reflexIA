import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

import Button from '../../../components/Button'
import type { WorkshopTheory } from '../../../models/criticalIncident'

/* ------------------------------------------------
   TheoryReferenceSidebar — marco teórico (RF-03)
   Panel con el marco teórico del taller y sus lecturas
   sugeridas, visibles mientras el estudiante escribe.
   Pantalla ancha (desde 1280 px): siempre visible, como
   columna a la derecha. Móvil y tablet (360 px en
   adelante): plegable, cerrado por defecto para no
   alargar la página.
   El breakpoint es xl porque el menú lateral de la app ya
   ocupa 240 px y a 1024 px el formulario quedaría muy angosto.
   Sin lógica propia (R5): solo el estado del pliegue.
   Incluye estados de carga, error y vacío (R9).
   ------------------------------------------------ */

interface TheoryReferenceSidebarProps {
  /** Marco teórico del taller (null si no hay). */
  theory: WorkshopTheory | null
  isLoading: boolean
  /** Mensaje de error (null si no hay error). */
  error: string | null
  onRetry: () => void
}

const PANEL_ID = 'theory-reference-panel'

export default function TheoryReferenceSidebar({
  theory,
  isLoading,
  error,
  onRetry,
}: TheoryReferenceSidebarProps) {
  // En pantallas angostas el panel se pliega; esto indica si está abierto.
  const [isOpen, setIsOpen] = useState(false)

  /** Dibuja el contenido según el estado: carga, error, vacío o el marco teórico. */
  function renderContent() {
    /* ---- Estado de carga ---- */
    if (isLoading) {
      return (
        <div
          className="space-y-3"
          role="status"
          aria-busy="true"
          aria-label="Cargando marco teórico"
        >
          <div className="h-24 rounded-lg bg-border/50 animate-pulse" />
          <div className="h-24 rounded-lg bg-border/50 animate-pulse" />
        </div>
      )
    }

    /* ---- Estado de error ---- */
    if (error) {
      return (
        <div role="alert" className="space-y-3">
          <p className="text-texto">{error}</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Reintentar
          </Button>
        </div>
      )
    }

    /* ---- Estado vacío ---- */
    if (!theory) {
      return <p className="text-texto/70">Este taller todavía no tiene marco teórico.</p>
    }

    return (
      <>
        <div className="space-y-3">
          {theory.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-base leading-relaxed text-texto/80">
              {paragraph}
            </p>
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="font-heading font-semibold text-texto">Lecturas sugeridas</h3>
          <ul className="space-y-2">
            {theory.readings.map((reading) => (
              <li
                key={reading}
                // break-words: las direcciones DOI son largas y no deben salirse.
                className="break-words rounded-lg border border-border bg-bg p-3 text-sm leading-relaxed text-texto/80"
              >
                {reading}
              </li>
            ))}
          </ul>
        </div>
      </>
    )
  }

  return (
    <aside
      aria-label="Marco teórico"
      className="rounded-xl border border-border bg-surface"
    >
      {/* Botón de pliegue: solo en móvil y tablet */}
      <div className="p-2 xl:hidden">
        <Button
          variant="ghost"
          fullWidth
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls={PANEL_ID}
        >
          <span className="flex-1 text-left font-heading font-semibold">
            Marco teórico
          </span>
          <ChevronDown
            size={20}
            aria-hidden="true"
            className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </Button>
      </div>

      <div
        id={PANEL_ID}
        className={`
          ${isOpen ? 'block' : 'hidden'} xl:block
          space-y-4 border-t border-border p-4 md:p-5 xl:border-t-0
        `}
      >
        <h2 className="hidden font-heading font-semibold text-lg text-texto xl:block">
          Marco teórico
        </h2>

        {renderContent()}
      </div>
    </aside>
  )
}
