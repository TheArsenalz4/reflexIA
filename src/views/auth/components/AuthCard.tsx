import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

/* ------------------------------------------------
   AuthCard — marco de las páginas públicas de acceso

   Repite el diseño del inicio de sesión (LoginView):
   fondo de la app, enlace para volver, tarjeta blanca
   centrada y la marca ReflexIA con un ícono.

   Lo usan /crear-contrasena y /recuperar-contrasena.
   ------------------------------------------------ */

interface AuthCardProps {
  /** Ícono de lucide-react que acompaña a la marca. */
  icon: ReactNode
  /** Enlace de arriba de la tarjeta (por ejemplo, volver al inicio de sesión). */
  backTo: string
  backLabel: string
  children: ReactNode
}

/** Marco común de las páginas de contraseña: enlace para volver, tarjeta y marca. */
export default function AuthCard({ icon, backTo, backLabel, children }: AuthCardProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <Link
          to={backTo}
          className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-md text-base font-medium text-primary hover:text-accent-ia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {backLabel}
        </Link>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-md sm:p-8">
          <div className="mb-7 flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-3 text-primary">{icon}</div>
            <div>
              <p className="font-heading text-xl font-bold text-primary">
                Reflex<span className="text-accent-ia">IA</span>
              </p>
              <p className="text-sm text-texto/65">Acceso institucional</p>
            </div>
          </div>

          {children}
        </section>
      </div>
    </main>
  )
}
