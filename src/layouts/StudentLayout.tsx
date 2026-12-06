import { type ReactNode, useState, useEffect } from 'react'
import { Outlet, Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ClipboardList,
  Lightbulb,
  LayoutDashboard,
  Menu,
  X,
  UserRound,
  LogOut,
  CheckCircle2,
  Lock,
} from 'lucide-react'
import { theoryQuizService } from '../services/theoryQuizService'
import WelcomeNameModal from '../components/WelcomeNameModal'
import { useAuth } from '../hooks/useAuth'

/* ------------------------------------------------
   StudentLayout — marco visual del Estudiante
   Header + sidebar con navegación lineal de talleres
   + área de contenido. Responsive: sidebar colapsable.

   El menú muestra si el marco teórico está aprobado y
   pone un candado en Talleres mientras no lo esté
   (dependencia HU-03 → HU-04). Las pantallas hijas se
   dibujan dentro de <Outlet />.

   Nota: este layout consulta theoryQuizService
   directamente; lo ideal según la regla R4 sería
   hacerlo a través de un hook.
   ------------------------------------------------ */

/** Un enlace del menú lateral. */
interface NavItem {
  /** Texto visible. */
  label: string
  /** Ruta a la que lleva. */
  path: string
  /** Ícono de lucide-react. */
  icon: ReactNode
}

/** Enlaces del menú del estudiante, en el orden del ciclo reflexivo. */
const navItems: NavItem[] = [
  { label: 'Mi progreso', path: '/estudiante', icon: <LayoutDashboard size={20} /> },
  { label: 'Marco teórico', path: '/estudiante/marco-teorico', icon: <BookOpen size={20} /> },
  { label: 'Talleres', path: '/estudiante/talleres', icon: <ClipboardList size={20} /> },
  { label: 'Innovaciones', path: '/estudiante/innovaciones', icon: <Lightbulb size={20} /> },
]

export default function StudentLayout() {
  // En móvil el menú lateral empieza oculto y se abre con el botón de hamburguesa.
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // null = aún no se sabe; true/false = marco teórico aprobado o no.
  const [isTheoryApproved, setIsTheoryApproved] = useState<boolean | null>(null)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  // Consulta si el marco teórico está aprobado. Depende de la ruta para volver
  // a consultar al navegar (por ejemplo, al volver del cuestionario recién aprobado).
  useEffect(() => {
    theoryQuizService.getApprovalStatus().then((status) => {
      setIsTheoryApproved(status.isApproved)
    })
  }, [location.pathname])

  /** Cierra la sesión y vuelve al login; si falla, muestra un aviso. */
  async function handleSignOut() {
    setSignOutError(null)
    try {
      await signOut()
      navigate('/iniciar-sesion', { replace: true })
    } catch (error) {
      console.error('No se pudo cerrar la sesión:', error)
      setSignOutError('No se pudo cerrar la sesión. Inténtalo nuevamente.')
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      {/* ===== Header ===== */}
      <header className="bg-surface border-b border-border h-14 px-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="md:hidden p-1.5 rounded-lg hover:bg-bg transition-colors"
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <span className="font-heading font-bold text-xl text-primary">
            Reflex<span className="text-accent-ia">IA</span>
          </span>
          <span className="hidden sm:inline text-xs bg-accent-ia/10 text-accent-ia px-2 py-0.5 rounded-full font-medium">
            Estudiante
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Nombre de la persona (o su correo, si aún no lo escribe). */}
          {user?.email && (
            <span
              className="hidden md:inline text-xs text-texto/60 font-medium truncate max-w-[200px]"
              title={user.email}
            >
              {user.name || user.email}
            </span>
          )}
          {/* "Mi cuenta": corregir el nombre y cambiar la contraseña (HU-08). */}
          <Link
            to="/estudiante/mi-cuenta"
            className="flex items-center gap-2 text-sm text-texto/60 hover:text-texto transition-colors"
            aria-label="Mi cuenta"
          >
            <UserRound size={18} />
            <span className="hidden sm:inline">Mi cuenta</span>
          </Link>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 text-sm text-texto/60 hover:text-texto transition-colors"
            aria-label="Cerrar sesión"
          >
            <LogOut size={18} />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      {signOutError && (
        <p role="alert" className="border-b border-border bg-primary/5 px-4 py-2 text-sm text-texto">
          {signOutError}
        </p>
      )}

      <div className="flex flex-1">
        {/* ===== Sidebar ===== */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/30 z-30 md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          className={`
            fixed md:sticky top-14 left-0 h-[calc(100vh-3.5rem)] shrink-0
            w-60 bg-surface border-r border-border
            flex flex-col p-4 gap-1
            z-30 transition-transform duration-200
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          `}
        >
          <nav className="space-y-1">
            {navItems.map((item) => {
              // Dos enlaces llevan indicadores extra: Marco teórico y Talleres.
              const isTheoryItem = item.path === '/estudiante/marco-teorico'
              const isTalleresItem = item.path === '/estudiante/talleres'

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/estudiante'}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-accent-ia/10 text-accent-ia'
                        : 'text-texto/70 hover:bg-accent-ia/5 hover:text-accent-ia'
                    }`
                  }
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>

                  {/* Indicador marco teórico: aprobado */}
                  {isTheoryItem && isTheoryApproved === true && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-ia bg-accent-ia/10 px-1.5 py-0.5 rounded-full"
                      title="Marco teórico aprobado"
                    >
                      <CheckCircle2 size={12} />
                      <span className="hidden lg:inline text-[10px]">Listo</span>
                    </span>
                  )}

                  {/* Indicador marco teórico: pendiente */}
                  {isTheoryItem && isTheoryApproved === false && (
                    <span
                      className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded-full"
                      title="Evaluación requerida"
                    >
                      Req.
                    </span>
                  )}

                  {/* Indicador talleres: bloqueado si no ha aprobado */}
                  {isTalleresItem && isTheoryApproved === false && (
                    <span
                      className="text-texto/40"
                      title="Bloqueado hasta aprobar el marco teórico"
                    >
                      <Lock size={13} />
                    </span>
                  )}
                </NavLink>
              )
            })}
          </nav>
        </aside>

        {/* ===== Contenido principal ===== */}
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          {/* Aquí se dibuja la pantalla hija de la ruta actual. */}
          <Outlet />
        </main>
      </div>

      {/* Pide el nombre la primera vez que se entra sin él (obligatorio). */}
      <WelcomeNameModal />
    </div>
  )
}
