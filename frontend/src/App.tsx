import { useMemo } from 'react'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth } from './auth/RequireAuth'
import { TopProgressProvider } from './components/TopProgress'
import { DashboardLayout } from './components/dashboard/DashboardLayout'
import { ColorModeProvider } from './lib/ColorModeProvider'
import { useColorMode } from './lib/color-mode-context'
import { Analytics } from './pages/Analytics'
import { Dashboard } from './pages/Dashboard'
import { Landing } from './pages/Landing'
import { Settings } from './pages/Settings'
import { SharedChat } from './pages/SharedChat'
import { Usage } from './pages/Usage'
import { AgentsPage } from './pages/documents/AgentsPage'
import { ProjectPage } from './pages/documents/ProjectPage'
import { ProjectsPage } from './pages/documents/ProjectsPage'
import { DemoPage } from './pages/auth/DemoPage'
import { LoginPage } from './pages/auth/LoginPage'
import { SignUpPage } from './pages/auth/SignUpPage'
import { createAppTheme } from './theme'

function ThemedApp() {
  const { mode } = useColorMode()
  const theme = useMemo(() => createAppTheme(mode), [mode])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <TopProgressProvider>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <DashboardLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="chats/:threadId" element={<Dashboard />} />
                <Route path="usage" element={<Usage />} />
                <Route path="admin">
                  <Route path="analytics" element={<Analytics />} />
                </Route>
                <Route path="documents">
                  <Route
                    index
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route path="projects">
                    <Route index element={<ProjectsPage />} />
                    <Route path=":projectId" element={<ProjectPage />} />
                    <Route
                      path=":projectId/chat/:threadId"
                      element={<Dashboard />}
                    />
                    <Route path=":projectId/chat" element={<Dashboard />} />
                  </Route>
                  <Route path="agents" element={<AgentsPage />} />
                </Route>
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/demo" element={<DemoPage />} />
              <Route path="/share/:token" element={<SharedChat />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </TopProgressProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}

function App() {
  return (
    <ColorModeProvider>
      <ThemedApp />
    </ColorModeProvider>
  )
}

export default App
