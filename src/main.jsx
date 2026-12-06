import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { Capacitor } from '@capacitor/core'
import { ScreenOrientation } from '@capacitor/screen-orientation'
import { StatusBar } from '@capacitor/status-bar'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'
import './fonts.css'

if (Capacitor.isNativePlatform()) {
  void ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {})
  void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {})
  void StatusBar.setBackgroundColor({ color: '#06150e' }).catch(() => {})
  void StatusBar.hide().catch(() => {})
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
