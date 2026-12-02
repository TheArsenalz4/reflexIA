import { Info } from 'lucide-react'

/* ------------------------------------------------
   PrototypeNotice — HU-06 / RF-06

   Aclara qué ajustes ya se guardan en la API y cuál
   todavía se conserva solo en este navegador.

   No recibe datos: siempre muestra el mismo mensaje.
   ------------------------------------------------ */
export default function PrototypeNotice() {
  return (
    // Caja con borde y fondo celeste suave (color secundario del proyecto).
    <div className="flex items-start gap-3 rounded-xl border border-secondary/30 bg-secondary/5 p-4">
      {/* Ícono decorativo: aria-hidden evita que el lector de pantalla lo lea. */}
      <Info size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      <p className="text-sm text-texto md:text-base">
        <strong className="font-medium">Alcance de la configuración.</strong> Los plazos e intentos
        de los talleres se guardan en el servidor. El ajuste del marco teórico se conserva solo en
        este navegador y todavía no modifica las reglas del cuestionario.
      </p>
    </div>
  )
}
