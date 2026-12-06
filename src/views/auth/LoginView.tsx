import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CircleAlert, Clock, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'

import Button from '../../components/Button'
import { useAuth } from '../../hooks/useAuth'
import { StudentAuthError } from '../../services/authService'
import { INSTITUTIONAL_DOMAIN, type WhitelistRole } from '../../models/whitelist'

/* ------------------------------------------------
   LoginView — HU-08 / RF-08

   Formulario único de inicio de sesión para los tres
   roles. Flujo:
     1. El usuario escribe correo @ucen.cl y contraseña.
     2. signIn() (de AuthContext) valida con la API de Django
        y con la whitelist, y devuelve el rol.
     3. Se redirige al panel de ese rol o, si la persona
        venía de una página de ese panel (por ejemplo,
        porque su sesión venció), de vuelta a esa página.
   Si ya hay una sesión abierta, redirige de inmediato.
   Si la sesión venció, muestra el aviso (sessionNotice).

   No pide RUT (Ley 21.719, AI_GUIDELINES §8).
   ------------------------------------------------ */

/**
 * Mensaje para credenciales incorrectas o correo no autorizado. Es el mismo
 * en ambos casos a propósito: así no se revela qué correos existen.
 */
const GENERIC_CREDENTIAL_ERROR =
  'No pudimos iniciar sesión. Verifica tus credenciales y que tu correo esté autorizado.'

/** Ruta del panel de cada rol, a donde se va después de iniciar sesión. */
function getRoleRedirect(role: WhitelistRole | null): string {
  switch (role) {
    case 'teacher':
      return '/docente'
    case 'admin':
      return '/admin'
    case 'student':
    default:
      return '/estudiante'
  }
}

/**
 * A dónde ir después de entrar: la página de la que venía (la guarda
 * `RequireAuth` en `state.from`), si es del panel de su rol; si no, el inicio
 * del panel. Así nadie llega a un panel ajeno con el enlace anterior.
 */
function getPostLoginPath(role: WhitelistRole | null, from: unknown): string {
  const home = getRoleRedirect(role)
  if (typeof from === 'string' && (from === home || from.startsWith(`${home}/`))) return from
  return home
}

export default function LoginView() {
  const { signIn, status, role, sessionNotice, retryAuthorization } = useAuth()
  const navigate = useNavigate()
  // Página de la que venía (la guarda RequireAuth al mandar al login).
  const from = (useLocation().state as { from?: unknown } | null)?.from
  // Campos "controlados": React guarda lo que el usuario escribe en el estado.
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  // true mientras se espera la respuesta del servidor (el botón muestra carga).
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Validación en tiempo real: alerta cuando el usuario ha escrito y aún no termina en @ucen.cl.
  const isDomainInvalid =
    email.trim().length > 0 &&
    !email.trim().toLowerCase().endsWith(INSTITUTIONAL_DOMAIN.toLowerCase())

  // Si ya hay sesión, no tiene sentido mostrar el login: se va al panel del rol.
  if (status === 'authenticated') {
    return <Navigate to={getPostLoginPath(role, from)} replace />
  }

  /** Envía el formulario: inicia sesión y redirige, o muestra el error correspondiente. */
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Evita que el navegador recargue la página al enviar el formulario.
    event.preventDefault()
    if (isDomainInvalid) {
      setError(`Ingresa un correo institucional válido que termine en ${INSTITUTIONAL_DOMAIN}.`)
      return
    }
    setError(null)
    setIsSubmitting(true)

    try {
      const userRole = await signIn(email, password)
      navigate(getPostLoginPath(userRole, from), { replace: true })
    } catch (cause) {
      // Los errores inesperados (no del servicio) se registran en la consola.
      if (!(cause instanceof StudentAuthError)) {
        console.error('No se pudo iniciar sesión:', cause)
      }

      // Se traduce el código del error a un mensaje que explica cómo corregirlo (regla R10).
      // El servidor cuenta también los correos que no existen: decir cuántos
      // intentos quedan no revela cuáles están registrados.
      const code = cause instanceof StudentAuthError ? cause.code : null
      const detail = cause instanceof StudentAuthError ? cause.detail : undefined
      if (code === 'invalid-email') {
        setError(`Ingresa un correo institucional válido que termine en ${INSTITUTIONAL_DOMAIN}.`)
      } else if (code === 'unavailable') {
        setError('No pudimos validar tu acceso. Revisa tu conexión e inténtalo nuevamente.')
      } else if (code === 'locked') {
        setError(detail ?? 'Demasiados intentos fallidos: tu cuenta está bloqueada por unos minutos. Vuelve a intentarlo más tarde.')
      } else if (code === 'invalid-credentials' && detail) {
        setError(detail)
      } else {
        setError(GENERIC_CREDENTIAL_ERROR)
      }
    } finally {
      // Pase lo que pase, se quita el estado de carga del botón.
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-md text-base font-medium text-primary hover:text-accent-ia focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Volver al inicio
        </Link>

        <section className="rounded-2xl border border-border bg-surface p-6 shadow-md sm:p-8">
          <div className="mb-7 flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-3 text-primary">
              <LockKeyhole size={24} aria-hidden="true" />
            </div>
            <div>
              <p className="font-heading text-xl font-bold text-primary">
                Reflex<span className="text-accent-ia">IA</span>
              </p>
              <p className="text-sm text-texto/65">Acceso institucional</p>
            </div>
          </div>

          <h1 className="font-heading text-2xl font-bold text-texto">
            Inicia sesión
          </h1>
          <p className="mt-2 text-base leading-relaxed text-texto/70">
            Ingresa con tu correo institucional y la contraseña de tu cuenta.
            El sistema te redirigirá a tu panel correspondiente (estudiante, docente o administrador).
          </p>

          {/* La sesión anterior venció: se explica por qué hay que volver a entrar. */}
          {sessionNotice && (
            <p
              role="status"
              className="mt-5 flex items-start gap-2 rounded-lg border border-secondary/30 bg-secondary/5 p-3 text-base text-texto"
            >
              <Clock size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              {sessionNotice}
            </p>
          )}

          <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="institutional-email" className="mb-2 block text-base font-medium text-texto">
                Correo institucional
              </label>
              <input
                id="institutional-email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                maxLength={254}
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  if (error) setError(null)
                }}
                placeholder={`nombre${INSTITUTIONAL_DOMAIN}`}
                aria-invalid={isDomainInvalid}
                aria-describedby={isDomainInvalid ? 'email-domain-alert' : undefined}
                className={`min-h-12 w-full rounded-lg border bg-surface px-4 py-3 text-base text-texto placeholder:text-texto/40 focus:outline-none focus:ring-2 ${
                  isDomainInvalid
                    ? 'border-perf-fail focus:border-perf-fail focus:ring-perf-fail/20'
                    : 'border-border focus:border-primary focus:ring-primary/20'
                }`}
              />
              {isDomainInvalid && (
                <p
                  id="email-domain-alert"
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-sm font-medium text-perf-fail"
                >
                  <CircleAlert size={15} className="shrink-0" aria-hidden="true" />
                  Debe terminar en {INSTITUTIONAL_DOMAIN}.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-base font-medium text-texto">
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-texto focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {/* Debajo del campo, para que el orden con Tab sea correo → contraseña. */}
              <div className="mt-1 flex justify-end">
                <Link
                  to="/recuperar-contrasena"
                  className="inline-flex min-h-11 items-center rounded-md text-sm font-medium text-primary underline-offset-4 hover:text-accent-ia hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-base text-texto"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              fullWidth
              size="lg"
              isLoading={isSubmitting}
              icon={!isSubmitting ? <ArrowRight size={18} /> : undefined}
              disabled={status === 'error'}
            >
              Iniciar sesión
            </Button>
          </form>

          <div className="mt-6 flex items-start gap-3 rounded-xl bg-bg p-4">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-accent-ia" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-texto/70">
              El acceso se valida con tu cuenta institucional y la lista de correos
              autorizados. No solicitamos RUT ni otros identificadores sensibles.
            </p>
          </div>

          {/* Si la API no responde, se ofrece reintentar la verificación. */}
          {status === 'error' && (
            <div className="mt-4 space-y-3">
              <p role="status" className="text-sm text-texto/70">
                El servicio de acceso no está disponible. Revisa tu conexión o
                inténtalo nuevamente.
              </p>
              <Button variant="outline" fullWidth onClick={retryAuthorization}>
                Reintentar verificación
              </Button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
