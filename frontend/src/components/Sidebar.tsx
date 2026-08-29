import { Home, LayoutDashboard, LogOut } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { initials, roleLabel, useSession } from '../lib/session'

interface NavItem {
  label: string
  to: string
  icon: typeof Home
}

export function Sidebar() {
  const { user, logout } = useSession()
  const location = useLocation()
  if (!user) return null

  const items: NavItem[] =
    user.role === 'teacher'
      ? [
          { label: 'Inicio', to: '/teacher/cursos', icon: Home },
          { label: 'Curso', to: '/teacher/curso', icon: LayoutDashboard },
        ]
      : [
          { label: 'Inicio', to: '/student', icon: Home },
          { label: 'Curso', to: '/student/curso', icon: LayoutDashboard },
        ]

  return (
    <aside className="flex h-full w-[250px] shrink-0 flex-col border-r border-tn-border bg-tn-bg">
      <div className="px-5 pt-6 pb-4">
        <span className="text-xl font-bold text-tn-primary" style={{ fontFamily: 'var(--font-primary)' }}>
          Codazo
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 px-3 py-2">
        {items.map((item) => {
          const active =
            item.to === '/student'
              ? location.pathname === '/student'
              : item.to === '/student/curso'
                ? location.pathname.startsWith('/student/curso') || location.pathname.startsWith('/student/historial')
                : location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to))
          const Icon = item.icon
          return (
            <Link
              key={item.label}
              to={item.to}
              viewTransition
              className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? 'bg-tn-active-bg text-tn-primary font-semibold' : 'text-tn-text-secondary hover:text-tn-text-primary'
              }`}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="flex items-center justify-between border-t border-tn-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-tn-hover/40 text-sm font-semibold text-tn-text-primary">
            {initials(user.display_name || user.username)}
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-tn-text-primary">{user.display_name || user.username}</p>
            <p className="text-xs text-tn-text-secondary">{roleLabel(user.role)}</p>
          </div>
        </div>
        <button onClick={logout} className="text-tn-text-secondary hover:text-tn-danger cursor-pointer" title="Salir">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  )
}
