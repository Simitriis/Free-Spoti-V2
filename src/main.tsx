import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'

class Boundary extends React.Component<{ children: React.ReactNode }, { err?: Error }> {
  state: { err?: Error } = {}
  static getDerivedStateFromError(err: Error) { return { err } }
  componentDidCatch(err: Error, info: React.ErrorInfo) {
    console.error('App crashed:', err, info.componentStack)
  }
  reset = () => {
    try {
      const r = indexedDB.deleteDatabase('tunes')
      r.onsuccess = r.onerror = r.onblocked = () => location.reload()
    } catch {
      location.reload()
    }
  }
  render() {
    const { err } = this.state
    if (!err) return this.props.children
    return (
      <div role="alert" style={{ padding: 20, fontFamily: 'system-ui, sans-serif', color: '#f4f4f5', background: '#0b0b0e', minHeight: '100vh' }}>
        <h2 style={{ marginTop: 0 }}>Something went wrong</h2>
        <p style={{ color: '#ff8080', wordBreak: 'break-word' }}>{err.message || 'Unknown error'}</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, color: '#9a9aa5' }}>{(err.stack ?? '').split('\n').slice(0, 6).join('\n')}</pre>
        <button onClick={() => location.reload()} style={{ padding: '10px 18px', marginRight: 8, borderRadius: 999, border: 0, background: '#1db954', color: '#000', fontWeight: 700 }}>Reload</button>
        <button onClick={this.reset} style={{ padding: '10px 18px', borderRadius: 999, border: '1px solid #666', background: 'transparent', color: '#f4f4f5' }}>Reset saved data</button>
      </div>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <Boundary>
        <App />
      </Boundary>
    </HashRouter>
  </React.StrictMode>
)
