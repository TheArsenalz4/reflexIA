import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'

import { useWorkshops } from '../../../hooks/useWorkshops'
import type { Workshop } from '../../../models/criticalIncident'
import { workshopRoute } from '../../../utils/routes'
import { useWorkshopResult } from '../hooks/useWorkshopResult'
import Button from '../../../components/Button'
import { UNLOCK_GRADE } from '../../../models/criticalIncident'
import WorkshopSelector from './WorkshopSelector'
import WorkshopResultBanner from './WorkshopResultBanner'
import IncidentWizard from './IncidentWizard'

/* ------------------------------------------------
   WorkshopWorkspace — selector de talleres + asistente
   El asistente es por taller (1 a 4) y el taller elegido
   vive en la URL (/estudiante/talleres/:workshopId), dentro de
   la sección Talleres: así la lista puede abrir uno concreto, al
   recargar no se pierde y el botón "atrás" funciona.
   Solo se monta cuando el marco teórico está aprobado.
   Un taller con nota muestra el resultado y los comentarios
   del docente. El siguiente se abre solo con 7,0, y un taller
   con 7,0 queda en solo lectura.
   ------------------------------------------------ */

/** Taller al que se redirige cuando el de la URL no existe: el que tiene un
    borrador en curso, si no el primero disponible y, si no, el primero. */
function pickDefaultWorkshopId(workshops: Workshop[]): string | null {
  const preferred =
    workshops.find((w) => w.status === 'in-progress') ??
    workshops.find((w) => w.status === 'available') ??
    workshops[0]

  return preferred ? preferred.id : null
}

export default function WorkshopWorkspace() {
  const { workshopId: requestedWorkshopId } = useParams<{ workshopId: string }>()
  const navigate = useNavigate()

  const { workshops, isLoading, error, retry, refresh } = useWorkshops()

  const selectedWorkshop =
    workshops.find((w) => w.id === requestedWorkshopId) ?? null
  const selectedWorkshopId = selectedWorkshop ? selectedWorkshop.id : null

  /* Nota y comentarios del docente, si el taller ya fue calificado. */
  const workshopResult = useWorkshopResult(selectedWorkshopId)

  /* Al cambiar de taller se actualizan los estados del selector. Se hace
     en un efecto para que corra después de que el asistente anterior se
     desmonte y guarde lo escrito, y así el estado "en curso" sea el real. */
  useEffect(() => {
    refresh()
  }, [selectedWorkshopId, refresh])

  /* Con un taller que no existe en la URL se redirige al que corresponde.
     Se hace una sola vez: después la URL fija el taller y no salta cuando
     cambian los estados (por ejemplo, al aprobar uno). */
  if (!isLoading && !error && !selectedWorkshop) {
    const defaultWorkshopId = pickDefaultWorkshopId(workshops)
    if (defaultWorkshopId) {
      return <Navigate to={workshopRoute(defaultWorkshopId)} replace />
    }
  }

  return (
    <div className="space-y-6">
      <WorkshopSelector
        workshops={workshops}
        selectedWorkshopId={selectedWorkshopId}
        isLoading={isLoading}
        error={error}
        onSelect={(workshopId) => navigate(workshopRoute(workshopId))}
        onRetry={retry}
      />

      {workshopResult.error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-4">
          <p className="text-texto">{workshopResult.error}</p>
          <Button variant="outline" size="sm" onClick={() => void workshopResult.retry()}>
            Reintentar
          </Button>
        </div>
      )}

      {selectedWorkshop && workshopResult.result && (
        <WorkshopResultBanner
          workshopId={selectedWorkshop.id}
          result={workshopResult.result}
          hasNext={selectedWorkshop.number < workshops.length}
        />
      )}

      {selectedWorkshopId && !error && (
        <IncidentWizard
          key={selectedWorkshopId}
          workshopId={selectedWorkshopId}
          onDraftChange={refresh}
          isLocked={(selectedWorkshop?.bestScore ?? 0) >= UNLOCK_GRADE}
        />
      )}
    </div>
  )
}
