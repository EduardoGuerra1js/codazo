import { GraduationCap, LogIn } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui'
import { api, ApiError, type Role } from '../lib/api'
import { useSession } from '../lib/session'

const DEFAULTS: Record<Role, { username: string; password: string; display_name: string }> = {
  student: { username: 'alex', password: 'secreto123', display_name: 'Alex Rivera' },
  teacher: { username: 'profe', password: 'secreto123', display_name: 'Prof. Silva' },
}

export function LoginPage() {
  const [role, setRole] = useState<Role>('student')
  const [username, setUsername] = useState(DEFAULTS.student.username)
  const [password, setPassword] = useState(DEFAULTS.student.password)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { login } = useSession()
  const navigate = useNavigate()

  const pickRole = (r: Role) => {
    setRole(r)
    setUsername(DEFAULTS[r].username)
    setPassword(DEFAULTS[r].password)
    setError(null)
  }

  const submit = async () => {
    setLoading(true)
    setError(null)
    try {
      let user
      try {
        user = await api.login({ username, password })
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          user = await api.register({ username, password, display_name: DEFAULTS[role].display_name, role })
        } else {
          throw err
        }
      }
      login(user)
      navigate(user.role === 'teacher' ? '/teacher/cursos' : '/student')
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'No se pudo conectar con el backend (¿está corriendo en :3211?).'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-tn-bg">
      {/* Halo de fondo: da profundidad sin distraer del formulario. */}
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[620px] -translate-x-1/2 rounded-full bg-tn-primary/10 blur-[120px]" />

      <div className="animate-rise relative w-[430px] rounded-2xl border border-tn-border bg-tn-surface p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-tn-primary/15 text-tn-primary">
              <GraduationCap size={26} />
            </span>
          </div>
          <div className="text-2xl font-bold text-tn-primary" style={{ fontFamily: 'var(--font-primary)' }}>
            Codazo
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-tn-text-secondary">
            Practica programación con un tutor que te guía con el material de tu curso, no con la respuesta.
          </p>
        </div>

        <div className="mb-5 flex rounded-lg border border-tn-border bg-tn-bg p-1">
          {(['student', 'teacher'] as Role[]).map((r) => (
            <button
              key={r}
              onClick={() => pickRole(r)}
              className={`flex-1 cursor-pointer rounded-md py-2 text-sm font-semibold transition-colors ${
                role === r ? 'bg-tn-primary text-tn-on-primary' : 'text-tn-text-secondary'
              }`}
            >
              {r === 'student' ? 'Estudiante' : 'Profesor'}
            </button>
          ))}
        </div>

        <label className="mb-3 block text-xs font-semibold text-tn-text-secondary">
          Usuario
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
          />
        </label>
        <label className="mb-4 block text-xs font-semibold text-tn-text-secondary">
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
          />
        </label>

        {error ? <p className="mb-3 text-sm text-tn-danger">{error}</p> : null}

        <Button icon={LogIn} loading={loading} className="w-full justify-center" onClick={submit}>
          Entrar
        </Button>

        <p className="mt-4 text-center text-xs leading-relaxed text-tn-text-secondary">
          Si es tu primera vez, se crea tu cuenta con estos datos.
        </p>
      </div>
    </div>
  )
}
