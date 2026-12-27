import { applyDisplay } from './components/PlayerHub'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext.tsx'
import MotionProvider from './motion/MotionProvider.tsx'
import './styles/index.css'
import './styles/screens/start.css'
import './styles/emotion-theme.css'
import './styles/components/confirm-window.css'
import './styles/components/feedback.css'

applyDisplay()
ReactDOM.createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <MotionProvider>
      <App />
    </MotionProvider>
  </ThemeProvider>,
)
