import { createRoot } from 'react-dom/client'
import { completeGoogleLogin } from './api/auth.js'
import './index.css'
import './motion.css'
import App from './app/App.jsx'
import { ToastProvider } from './components/common/Toast.jsx'

completeGoogleLogin()

createRoot(document.getElementById('root')).render(
    <ToastProvider><App /></ToastProvider>
)
