import { createContext, useContext, useState, type ReactNode } from 'react'
import type { PublicUser, Role } from './api'

interface SessionState {
  user: PublicUser | null
  login: (user: PublicUser) => void
  logout: () => void
}

const SessionContext = createContext<SessionState | null>(null)

const STORAGE_KEY = 'codazo:session'

/**
 * Se lee en el estado inicial, no en un efecto: si se leyera después, el guard
 * de rutas redirige al login en el primer render y se pierde el enlace directo.
 */
function readStoredUser(): PublicUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as PublicUser) : null
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(readStoredUser)

  const login = (u: PublicUser) => {
    setUser(u)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(u))
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem(STORAGE_KEY)
  }

  return <SessionContext.Provider value={{ user, login, logout }}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used within SessionProvider')
  return ctx
}

export function roleLabel(role: Role) {
  return role === 'teacher' ? 'Profesor(a)' : 'Estudiante'
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
