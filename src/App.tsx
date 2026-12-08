import { useEffect, useState } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import { useStore } from './store'
import { engine, BANDS } from './audio'
// EDIT A: Imported Library, Search, and Playlists from the new Browse file
import { Library, Search, Playlists } from './Browse'

function PlayerBar() {
  const { queue, idx, playing, toggle, next, prev, settings, set } = useStore()
  // EDIT C: Changed to use queue[idx] directly
  const t = queue[idx]; const [pos, setPos] = useState(0)

  useEffect(() => {
    const i = setInterval(() => setPos(engine.el.currentTime), 500)
    return () => clearInterval(i)
  }, [])

  if (!t) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#181818] border-t border-white/10 p-3 flex items-center gap-4 z-50">
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-white truncate">{t.title}</div>
        <div className="text-sm text-gray-400 truncate">{t.artist}</div>
      </div>
      <div className="flex items-center gap-2 text-white">
        <button onClick={prev} className="p-2 hover:text-white text-gray-400">⏮</button>
        <button onClick={toggle} className="text-2xl p-2 hover:scale-105 transition">{playing ? '⏸' : '▶'}</button>
        <button onClick={next} className="p-2 hover:text-white text-gray-400">⏭</button>
      </div>
      <div className="w-24 text-sm text-gray-400 text-right">
        {Math.floor(pos / 60)}:{String(Math.floor(pos % 60)).padStart(2, '0')} / {Math.floor((t.duration || 0) / 60)}:{String(Math.floor((t.duration || 0) % 60)).padStart(2, '0')}
      </div>
    </div>
  )
}

// Slider component for the personalization page
function Slider({ label, value, min, max, step, onChange }: any) {
  return (
    <label className="block mb-4">
      <span className="text-sm text-gray-400">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-[#1db954] mt-1" />
    </label>
  )
}

// Personalization page
function Personalization() {
    const { settings, set } = useStore()
    return (
        <div>
            <h1 className="text-4xl font-black tracking-tight mb-4 text-white">Personalization</h1>
            <Slider label="Volume" value={settings.volume} min={0} max={1} step={0.01} onChange={(v: number) => set({ volume: v })} />
            <h2 className="text-xl font-bold mt-6 mb-2 text-white">Equalizer</h2>
            {BANDS.map((b, i) => (
                <Slider key={b} label={`${b} Hz`} value={settings.eq[i]} min={-10} max={10} step={1} onChange={(v: number) => {
                    const eq = [...settings.eq]; eq[i] = v; set({ eq });
                }} />
            ))}
        </div>
    )
}

const link = ({ isActive }: { isActive: boolean }) => `block p-2 rounded ${isActive ? 'bg-[#1db954] text-black font-bold' : 'text-gray-400 hover:text-white'}`

export default function App() {
  const load = useStore(s => s.load)
  useEffect(() => { load() }, [load])

  return (
    <div className="flex min-h-screen bg-black text-white pb-24">
      {/* Sidebar */}
      <nav className="w-64 bg-[#121212] p-4 hidden md:block border-r border-white/10">
        <div className="text-2xl font-black mb-6 text-[#1db954]">Tunes</div>
        
        {/* EDIT D: Updated NavLinks */}
        <NavLink to="/" end className={link}>Your Library</NavLink><NavLink to="/search" className={link}>Search</NavLink><NavLink to="/playlists" className={link}>Playlists</NavLink><NavLink to="/personalization" className={link}>Personalization</NavLink></nav>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 max-w-5xl mx-auto w-full">
         {/* Mobile Nav */}
         <nav className="md:hidden flex flex-wrap gap-2 mb-6 border-b border-white/10 pb-4">
            <NavLink to="/" end className={link}>Library</NavLink>
            <NavLink to="/search" className={link}>Search</NavLink>
            <NavLink to="/playlists" className={link}>Playlists</NavLink>
            <NavLink to="/personalization" className={link}>Settings</NavLink>
         </nav>

        {/* EDIT D: Updated Routes */}
        <Routes><Route path="/" element={<Library />} /><Route path="/search" element={<Search />} /><Route path="/playlists" element={<Playlists />} /><Route path="/personalization" element={<Personalization />} /></Routes>
      </main>

      <PlayerBar />
    </div>
  )
}
