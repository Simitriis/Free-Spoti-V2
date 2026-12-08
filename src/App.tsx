import { useEffect, useRef, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { engine, BANDS } from './audio'
import { useStore } from './store'
import type { Settings } from './types'

const THEMES = { dark: ['#0b0b0e', '#16161c', '#f4f4f5', '#9a9aa5'], light: ['#f6f6f8', '#fff', '#111', '#666'], oled: ['#000', '#0c0c0c', '#f4f4f5', '#8a8a93'] }
const PAD = { compact: '.5rem', comfortable: '1rem', spacious: '1.5rem' }
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const coverCls = { square: 'rounded-none', rounded: 'rounded-lg', circle: 'rounded-full' }

function Library() {
  const { tracks, queue, idx, addFiles, play } = useStore()
  const cur = queue[idx]
  return (
    <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles([...e.dataTransfer.files]) }}>
      <h1 className="text-5xl font-black tracking-tight mb-4">Your Library</h1>
      <label className="card inline-block cursor-pointer mb-6">Add audio files (or drop them here)
        <input type="file" accept="audio/*" multiple hidden onChange={e => e.target.files && addFiles([...e.target.files])} /></label>
      {tracks.length === 0 && <p className="text-mute">No tracks yet. Everything stays on your device.</p>}
      <ul>{tracks.map((t, i) => (
        <li key={t.id}><button className="w-full text-left flex items-center gap-3 p-2 hover:bg-card rounded"
          onClick={() => play(i, tracks.map(x => x.id))} aria-label={`Play ${t.title} by ${t.artist}`}>
          <span className={`w-10 h-10 bg-card flex items-center justify-center ${coverCls[useStore.getState().settings.cover]}`}>♪</span>
          <span className="flex-1"><span className={cur === t.id ? 'text-accent font-semibold' : ''}>{t.title}</span>
            <span className="block text-sm text-mute">{t.artist}</span></span>
          <span className="text-mute text-sm">{fmt(t.duration)}</span></button></li>))}</ul>
    </div>)
}

function Slider({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex items-center gap-3 py-1"><span className="w-40 text-sm">{label}</span><input type="range" className="flex-1 accent-[var(--accent)]" {...p} /></label>
}
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card mb-4"><h2 className="text-xl font-bold mb-2">{title}</h2>{children}</section>
}
function Personalization() {
  const { settings: s, set, profiles, activeProfile, useProfile, saveProfile } = useStore()
  const [name, setName] = useState('')
  const pick = <K extends keyof Settings>(k: K, opts: Settings[K][]) =>
    <div className="flex gap-2 py-1">{opts.map(o => <button key={String(o)} onClick={() => set({ [k]: o } as Partial<Settings>)}
      className={`px-3 py-1 rounded-full border border-mute ${s[k] === o ? 'bg-accent text-black' : ''}`}>{String(o)}</button>)}</div>
  const exportProfile = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings: s, profiles }, null, 2)], { type: 'application/json' })); a.download = 'tunes-profile.json'; a.click() }
  const importProfile = async (f: File) => { const j = JSON.parse(await f.text()); set(j.settings); useStore.setState({ profiles: j.profiles }) }
  return (
    <div><h1 className="text-5xl font-black tracking-tight mb-4">Personalization</h1>
      <Group title="Profiles">
        <div className="flex flex-wrap gap-2 mb-2">{profiles.map(p => <button key={p.id} onClick={() => useProfile(p.id)}
          className={`px-3 py-1 rounded-full border border-mute ${p.id === activeProfile ? 'bg-accent text-black' : ''}`}>{p.name}</button>)}</div>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="New profile name" aria-label="New profile name" className="bg-bg p-2 rounded mr-2" />
        <button onClick={() => { if (name) { saveProfile(name); setName('') } }} className="px-3 py-2 rounded bg-accent text-black">Save current as profile</button>
        <div className="mt-3 flex gap-2"><button onClick={exportProfile} className="px-3 py-1 border border-mute rounded">Export JSON</button>
          <label className="px-3 py-1 border border-mute rounded cursor-pointer">Import JSON<input hidden type="file" accept=".json" onChange={e => e.target.files && importProfile(e.target.files[0])} /></label></div>
      </Group>
      <Group title="Appearance">
        <p className="text-sm text-mute">Theme</p>{pick('theme', ['dark', 'light', 'oled'])}
        <label className="flex items-center gap-3 py-1"><span className="w-40 text-sm">Accent color</span><input type="color" value={s.accent} onChange={e => set({ accent: e.target.value })} /></label>
        <p className="text-sm text-mute">Density</p>{pick('density', ['compact', 'comfortable', 'spacious'])}
        <p className="text-sm text-mute">Cover art shape</p>{pick('cover', ['square', 'rounded', 'circle'])}
        <Slider label={`Corner radius ${s.radius}px`} min={0} max={24} value={s.radius} onChange={e => set({ radius: +e.target.value })} />
        <Slider label={`Font size ${s.fontSize}px`} min={12} max={22} value={s.fontSize} onChange={e => set({ fontSize: +e.target.value })} />
      </Group>
      <Group title="Playback">
        <Slider label={`Speed ${s.speed.toFixed(2)}x`} min={0.5} max={2} step={0.05} value={s.speed} onChange={e => set({ speed: +e.target.value })} />
        <p className="text-sm text-mute mt-2">10-band equalizer (dB)</p>
        <div className="flex gap-2 items-end h-40">{BANDS.map((f, i) => (
          <label key={f} className="flex flex-col items-center text-xs gap-1">
            <input type="range" min={-12} max={12} value={s.eq[i]} aria-label={`${f} Hz`}
              onChange={e => { const eq = [...s.eq]; eq[i] = +e.target.value; set({ eq }) }}
              style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 110 }} />{f >= 1000 ? f / 1000 + 'k' : f}</label>))}</div>
        <button onClick={() => set({ eq: Array(10).fill(0) })} className="mt-2 px-3 py-1 border border-mute rounded">Flat</button>
      </Group>
    </div>)
}

function PlayerBar() {
  const { tracks, queue, idx, playing, repeat, shuffle, toggle, next, prev, cycleRepeat, toggleShuffle, settings, set } = useStore()
  const t = tracks.find(x => x.id === queue[idx]); const [pos, setPos] = useState(0)
  useEffect(() => { const u = () => setPos(engine.el.currentTime); engine.el.addEventListener('timeupdate', u); return () => engine.el.removeEventListener('timeupdate', u) }, [])
  const B = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} className="px-2 text-lg hover:text-accent" />
  return (
    <footer role="region" aria-label="Player" className="fixed bottom-0 inset-x-0 backdrop-blur-xl bg-card/80 border-t border-white/10 p-3 flex items-center gap-4">
      <div className="w-1/4 truncate">{t ? <><b>{t.title}</b><div className="text-sm text-mute">{t.artist}</div></> : <span className="text-mute">Nothing playing</span>}</div>
      <div className="flex-1 flex flex-col items-center">
        <div><B aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}>{shuffle ? '🔀•' : '🔀'}</B><B aria-label="Previous" onClick={prev}>⏮</B>
          <B aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>{playing ? '⏸' : '▶'}</B><B aria-label="Next" onClick={next}>⏭</B>
          <B aria-label={`Repeat ${repeat}`} onClick={cycleRepeat}>{repeat === 'one' ? '🔂' : repeat === 'all' ? '🔁•' : '🔁'}</B></div>
        <div className="flex items-center gap-2 w-full max-w-xl text-xs text-mute"><span>{fmt(pos)}</span>
          <input type="range" aria-label="Seek" className="flex-1 accent-[var(--accent)]" min={0} max={t?.duration || 1} step={0.5} value={pos} onChange={e => (engine.el.currentTime = +e.target.value)} /><span>{fmt(t?.duration || 0)}</span></div></div>
      <input type="range" aria-label="Volume" className="w-1/6 accent-[var(--accent)]" min={0} max={1} step={0.01} value={settings.volume} onChange={e => set({ volume: +e.target.value })} />
    </footer>)
}

export default function App() {
  const { settings: s, load, toggle, next, prev } = useStore()
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const r = document.documentElement.style; const [bg, card, fg, mute] = THEMES[s.theme]
    r.setProperty('--bg', bg); r.setProperty('--card', card); r.setProperty('--fg', fg); r.setProperty('--mute', mute)
    r.setProperty('--accent', s.accent); r.setProperty('--r', s.radius + 'px'); r.setProperty('--fs', s.fontSize + 'px'); r.setProperty('--pad', PAD[s.density])
    engine.el.volume = s.volume
  }, [s])
  const ref = useRef({ toggle, next, prev }); ref.current = { toggle, next, prev }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.code === 'Space') { e.preventDefault(); ref.current.toggle() }
      if (e.code === 'ArrowRight' && e.shiftKey) ref.current.next()
      if (e.code === 'ArrowLeft' && e.shiftKey) ref.current.prev()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const link = ({ isActive }: { isActive: boolean }) => `block px-3 py-2 rounded ${isActive ? 'bg-card text-accent' : 'text-mute hover:text-fg'}`
  return (<div className="flex min-h-screen pb-28">
    <nav aria-label="Main" className="w-56 p-4 space-y-1 border-r border-white/10"><div className="text-2xl font-black mb-4">Tunes</div>
      <NavLink to="/" end className={link}>Your Library</NavLink><NavLink to="/personalization" className={link}>Personalization</NavLink></nav>
    <main className="flex-1 p-8 max-w-4xl"><Routes><Route path="/" element={<Library />} /><Route path="/personalization" element={<Personalization />} /></Routes></main>
    <PlayerBar /></div>)
}
