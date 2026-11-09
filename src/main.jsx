import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './index.css'
import App from './App.jsx'
import scriptFontUrl from '@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2?url'

const scriptFontPreload = document.createElement('link')
scriptFontPreload.rel = 'preload'
scriptFontPreload.as = 'font'
scriptFontPreload.type = 'font/woff2'
scriptFontPreload.crossOrigin = 'anonymous'
scriptFontPreload.href = scriptFontUrl
document.head.appendChild(scriptFontPreload)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
