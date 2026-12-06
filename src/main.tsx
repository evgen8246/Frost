import { createRoot } from 'react-dom/client'
import { App } from './App'
import { TrayMenu } from './TrayMenu'
import './styles.css'

const isTrayView = new URLSearchParams(window.location.search).get('view') === 'tray'
createRoot(document.getElementById('root')!).render(isTrayView ? <TrayMenu /> : <App />)
