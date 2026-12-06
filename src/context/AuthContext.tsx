/**
 * @module context/AuthContext
 *
 * Estado global de la sesión (HU-08), compartido con toda la app mediante la
 * Context API de React.
 *
 * `AuthProvider` envuelve la aplicación (ver `main.tsx`) y guarda:
 * - `user`: la persona que inició sesión (o null).
 * - `role`: su rol según la whitelist (`student`, `teacher` o `admin`).
 * - `status`: en qué punto está la verificación (cargando, autenticado, etc.).
 *
 * Cualquier componente lee estos datos con el hook `useAuth()`, sin tener que
 * pasarlos como props de componente en componente.
 *
 * Mientras la sesión está abierta, vuelve a consultar la API cada minuto y al
 * volver a la pestaña: si un administrador revoca el acceso, la sesión se
 * cierra sola.
 *
 * `updateName` guarda o corrige el nombre de la persona y lo actualiza en
 * toda la app (cabecera, modal de bienvenida y "Mi cuenta").
 *
 * Si la sesión se cierra porque el token venció (la API responde
 * `sesion_vencida`), deja un aviso en `sessionNotice`. Las rutas privadas
 * mandan al login, que lo muestra para explicar por qué hay que volver a entrar.
 */

import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { WhitelistRole } from '../models/whitelist'
import { restoreSession, signInUser, signOutUser, updateUserName } from '../services/authService'
import { onSessionEnd, TOKEN_STORAGE_KEY, type SessionUser } from '../services/session'

/** Cada cuánto se vuelve a comprobar que el acceso siga vigente. */
const RECHECK_INTERVAL_MS = 60_000

/** Aviso que muestra el login cuando la sesión venció. */
export const SESSION_EXPIRED_NOTICE =
  'Tu sesión venció. Vuelve a iniciar sesión para continuar donde estabas.'

/** Todo lo que el contexto entrega a los componentes. */
interface AuthContextValue {
  /** Usuario con sesión abierta (null si no hay sesión). */
  user: SessionUser | null
  /** Rol del usuario según la whitelist (null si no hay sesión). */
  role: WhitelistRole | null
  /**
   * Estado de la verificación:
   * - `loading`: se está comprobando la sesión o la whitelist.
   * - `authenticated`: sesión válida y autorizada.
   * - `unauthenticated`: no hay sesión.
   * - `error`: no se pudo verificar (el servidor no responde).
   */
  status: 'loading' | 'authenticated' | 'unauthenticated' | 'error'
  /** Aviso para el login, por ejemplo, que la sesión venció (null si no hay). */
  sessionNotice: string | null
  /** Inicia sesión y devuelve el rol, para que el login sepa a dónde redirigir. */
  signIn: (email: string, password: string) => Promise<WhitelistRole>
  /** Cierra la sesión. */
  signOut: () => Promise<void>
  /** Vuelve a intentar la verificación cuando el estado es `error`. */
  retryAuthorization: () => void
  /**
   * Guarda o corrige el nombre de la persona con sesión.
   * @throws {UserNameError} Si el nombre no es válido o no se pudo guardar.
   */
  updateName: (name: string) => Promise<void>
}

/** El contexto en sí. Empieza en null: solo tiene valor dentro de AuthProvider. */
export const AuthContext = createContext<AuthContextValue | null>(null)

interface AuthProviderProps {
  children: ReactNode
}

/** Proveedor de la sesión: debe envolver a todos los componentes que usan `useAuth()`. */
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [role, setRole] = useState<WhitelistRole | null>(null)
  const [status, setStatus] = useState<AuthContextValue['status']>('loading')
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)
  // Cambiar este número vuelve a ejecutar el useEffect de abajo (botón "Reintentar").
  const [authorizationAttempt, setAuthorizationAttempt] = useState(0)
  // Cuenta las verificaciones. Si llega la respuesta de una verificación vieja,
  // se ignora para que no pise a una más reciente.
  const latestAttempt = useRef(0)

  useEffect(() => {
    // isMounted evita actualizar el estado si el componente ya se desmontó.
    let isMounted = true

    /** Deja el estado como "sin sesión". */
    const showSignedOut = () => {
      latestAttempt.current++
      setUser(null)
      setRole(null)
      setStatus('unauthenticated')
    }

    /**
     * Pregunta a la API si la sesión sigue vigente.
     * `isFirstCheck` indica si es la carga de la app (o un reintento).
     */
    const verify = async (isFirstCheck: boolean) => {
      const attempt = ++latestAttempt.current
      try {
        const session = await restoreSession()
        // Si mientras esperábamos empezó otra verificación, esta ya no sirve.
        if (!isMounted || attempt !== latestAttempt.current) return
        if (!session) {
          showSignedOut()
          return
        }
        setUser(session.user)
        setRole(session.role)
        setStatus('authenticated')
      } catch (error) {
        if (!isMounted || attempt !== latestAttempt.current) return
        console.error('No se pudo verificar el acceso institucional:', error)
        // En una revisión periódica, un corte momentáneo no cierra la sesión:
        // la API igual rechaza cada petición que no esté autorizada.
        if (!isFirstCheck) return
        setUser(null)
        setRole(null)
        setStatus('error')
      }
    }

    // Avisa cuando la sesión se cierra (por ejemplo, el token dejó de servir).
    // Si venció, se deja el aviso para el login. Otro cierre no lo borra: tras
    // un vencimiento, la verificación siguiente también cierra la sesión.
    const unsubscribe = onSessionEnd((reason) => {
      if (!isMounted) return
      if (reason === 'expired') setSessionNotice(SESSION_EXPIRED_NOTICE)
      showSignedOut()
    })

    // Revisión periódica y al volver a la pestaña.
    const recheck = () => void verify(false)
    const interval = window.setInterval(recheck, RECHECK_INTERVAL_MS)
    // Si otra pestaña inició o cerró sesión, esta se actualiza.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === TOKEN_STORAGE_KEY) recheck()
    }
    window.addEventListener('focus', recheck)
    window.addEventListener('storage', handleStorage)

    void verify(true)

    // Limpieza: al desmontar (o al reintentar) se deja de escuchar.
    return () => {
      isMounted = false
      unsubscribe()
      window.clearInterval(interval)
      window.removeEventListener('focus', recheck)
      window.removeEventListener('storage', handleStorage)
    }
  }, [authorizationAttempt])

  /** Inicia sesión (correo + contraseña + whitelist) y guarda el resultado. */
  const signIn = useCallback(async (email: string, password: string): Promise<WhitelistRole> => {
    const result = await signInUser(email, password)
    // Descarta cualquier verificación que estuviera en curso.
    latestAttempt.current++
    setUser(result.user)
    setRole(result.role)
    setStatus('authenticated')
    setSessionNotice(null)
    return result.role
  }, [])

  /**
   * Cierra la sesión. El aviso de `onSessionEnd` limpia el estado en cuanto
   * se borra la sesión local; el aviso al servidor sigue en segundo plano.
   * Quien cierra la sesión a propósito no necesita el aviso de vencimiento.
   */
  const signOut = useCallback(async () => {
    setSessionNotice(null)
    await signOutUser()
  }, [])

  /** Guarda el nombre en el servidor y lo actualiza en la sesión. */
  const updateName = useCallback(async (name: string) => {
    const updated = await updateUserName(name)
    setUser(updated)
  }, [])

  /** Vuelve a ejecutar la verificación (sube el contador del useEffect). */
  const retryAuthorization = useCallback(() => {
    setStatus('loading')
    setAuthorizationAttempt((attempt) => attempt + 1)
  }, [])

  // useMemo evita crear un objeto nuevo en cada render: así los componentes
  // que usan useAuth() solo se vuelven a dibujar cuando algo cambia de verdad.
  const value = useMemo(
    () => ({ user, role, status, sessionNotice, signIn, signOut, retryAuthorization, updateName }),
    [user, role, status, sessionNotice, signIn, signOut, retryAuthorization, updateName],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
