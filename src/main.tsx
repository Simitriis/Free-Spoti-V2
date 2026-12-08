import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './index.css'

class Boundary extends React.Component<{ children: React.ReactNode }, { err?: Error }> {
  state: { err?: Error } = {}
  static getDerivedStateFromError(err: Error) { return { err } }
  reset = () => {
    const r = indexedDB.deleteDatabase('tunes')
    r.onsuccess = r.onerror = r.onblocked = () => location.reload()
  }
  render() {
    const { err } = this.state
    if (!err) return this.props.children
    return (
      <div style={{ padding: 16, fontFamily: 'sans-serif', color: '#f4f4f5', background: '#0b0b0e', minHeight: '100vh' }}>
        <h2>Something broke</h2>
        <p style={{ color: '#ff8080' }}>{err.message}</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, color: '#9a9aa5' }}>{(err.stack ?? '').split('\n').slice(0, 8).join('\n')}</pre>
        <button onClick={() => location.reload()} style={{ padding: 10, marginRight: 8 }}>Reload</button>
        <button onClick={this.reset} style={{ padding: 10 }}>Reset saved data</button>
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
