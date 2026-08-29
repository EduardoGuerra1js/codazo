import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { TooltipProvider } from './components/ui/tooltip'
import { LoginPage } from './pages/Login'
import { ArenaPage } from './pages/student/Arena'
import { CourseDetailPage } from './pages/student/CourseDetail'
import { HistoryPage } from './pages/student/History'
import { StudentDashboardPage } from './pages/student/StudentDashboard'
import { CoursesListPage } from './pages/teacher/CoursesList'
import { StudentFilePage } from './pages/teacher/StudentFile'
import { SubmissionDetailPage } from './pages/teacher/SubmissionDetail'
import { TeacherDashboardPage } from './pages/teacher/TeacherDashboard'
import type { Role } from './lib/api'
import { useSession } from './lib/session'

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-tn-bg text-tn-text-primary">
      <Sidebar />
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/" replace />
  if (user.role !== role) return <Navigate to={user.role === 'teacher' ? '/teacher/cursos' : '/student'} replace />
  return <Shell>{children}</Shell>
}

/** La Arena ocupa toda la pantalla: sin sidebar para no partir el espacio del editor. */
function FullGuard({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/" replace />
  if (user.role !== role) return <Navigate to={user.role === 'teacher' ? '/teacher/cursos' : '/student'} replace />
  return <>{children}</>
}

export default function App() {
  return (
    <TooltipProvider delayDuration={200} skipDelayDuration={300}>
      <Routes>
        <Route path="/" element={<LoginPage />} />

        <Route path="/student" element={<Guard role="student"><StudentDashboardPage /></Guard>} />
        <Route path="/student/curso" element={<Guard role="student"><CourseDetailPage /></Guard>} />
        <Route path="/student/arena/:alias" element={<FullGuard role="student"><ArenaPage /></FullGuard>} />
        <Route path="/student/historial/:alias" element={<Guard role="student"><HistoryPage /></Guard>} />

        <Route path="/teacher/cursos" element={<Guard role="teacher"><CoursesListPage /></Guard>} />
        <Route path="/teacher/curso" element={<Guard role="teacher"><TeacherDashboardPage /></Guard>} />
        <Route path="/teacher/alumno/:studentId" element={<Guard role="teacher"><StudentFilePage /></Guard>} />
        <Route
          path="/teacher/alumno/:studentId/envio/:sessionId"
          element={<Guard role="teacher"><SubmissionDetailPage /></Guard>}
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </TooltipProvider>
  )
}
