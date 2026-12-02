import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { BuildSyncProvider } from './context/BuildSyncContext.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BuildSyncProvider>
      <App />
    </BuildSyncProvider>
  </React.StrictMode>,
)
