import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { AuthProvider } from './auth/AuthProvider'
import { Landing } from './pages/Landing'
import { theme } from './theme'

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <Landing />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
