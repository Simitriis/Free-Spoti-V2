import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { engine, BANDS } from './audio'
import { useStore } from './store'
import { LocalFileSource } from './sources'
import { Art, Home, Icon, Library, Search, SettingsPage, fmt, toggleLike, useColor, useLiked } from './Browse'
import type { Settings } from './types'

const THEMES = { dark: ['#121212', '#1c1c1f', '#f4f4f5', '#a7a7ad'], light: ['#f6f6f8', '#fff', '#111', '#666'], oled: ['#000', '#0c0c0c', '#f4f4f5', '#8a8a93'] }
const PAD = { compact: '.5rem', comfortable: '1rem', spacious: '1.5rem' }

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
    <div className="flex flex-wrap gap-2 py-1">{opts.map(o => <button key={String(o)} onClick={() => set({ [k]: o } as Partial<Settings>)}
      className={`px-3 py-1 rounded-full border border-mute ${s[k] === o ? 'bg-accent text-black' : ''}`}>{String(o)}</button>)}</div>
  const exportProfile = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings: s, profiles }, null, 2)], { type: 'application/json' })); a.download = 'tunes-profile.json'; a.click() }
  const importProfile = async (f: File) => { const j = JSON.parse(await f.text()); set(j.settings); useStore.setState({ profiles: j.profiles }) }
  return (
    <div>
      <Link to="/settings" className="text-mute block mb-2">← Settings</Link>
      <h1 className="text-2xl font-bold mb-4">Personalization</h1>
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
        <p className="text-sm text-mute mt-2">10-band equalizer (dB). Saved in profiles, but it doesn't change the sound while streaming works without Web Audio.</p>
        <div className="flex gap-2 items-end h-40">{BANDS.map((f, i) => (
          <label key={f} className="flex flex-col items-center text-xs gap-1">
            <input type="range" min={-12} max={12} value={s.eq[i]} aria-label={`${f} Hz`}
              onChange={e => { const eq = [...s.eq]; eq[i] = +e.target.value; set({ eq }) }}
              style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 110 }} />{f >= 1000 ? f / 1000 + 'k' : f}</label>))}</div>
        <button onClick={() => set({ eq: Array(10).fill(0) })} className="mt-2 px-3 py-1 border border-mute rounded">Flat</button>
      </Group>
    </div>
  )
}

function usePos() {
  const [pos, setPos] = useState(0)
  useEffect(() => {
    const u = () => setPos(engine.el.currentTime || 0)
    engine.el.addEventListener('timeupdate', u)
    return () => engine.el.removeEventListener('timeupdate', u)
  }, [])
  return pos
}

function Player() {
  const { queue, idx, playing, repeat, shuffle, toggle, next, prev, cycleRepeat, toggleShuffle, settings, set } = useStore()
  const [open, setOpen] = useState(false)
  const pos = usePos()
  const t = queue?.[idx]
  const color = useColor(t?.art, t?.title ?? '')
  const liked = useLiked(t)

  useEffect(() => {
    const fix = () => {
      const d = engine.el.duration
      const st = useStore.getState()
      const cur = st.queue[st.idx]
      if (cur && cur.source !== 'audius' && !(cur.duration > 0) && isFinite(d) && d > 0) {
        LocalFileSource.updateDuration(cur.id, d)
        useStore.setState(s => ({
          tracks: s.tracks.map(x => (x.id === cur.id ? { ...x, duration: d } : x)),
          queue: s.queue.map(x => (x.id === cur.id ? { ...x, duration: d } : x)),
        }))
      }
    }
    engine.el.addEventListener('durationchange', fix)
    engine.el.addEventListener('loadedmetadata', fix)
    return () => { engine.el.removeEventListener('durationchange', fix); engine.el.removeEventListener('loadedmetadata', fix) }
  }, [])

  if (!t) return null
  const live = engine.el.duration
  const d = t.duration > 0 ? t.duration : isFinite(live) ? live : 0
  const pct = d ? Math.min(100, (pos / d) * 100) : 0
  const ctl = 'p-2 active:scale-90 hover:scale-110 transition-transform'

  return (
    <>
      <div className="fixed inset-0 z-50 flex flex-col gap-5 p-6 overflow-y-auto text-white"
        aria-hidden={!open}
        style={{
          background: `linear-gradient(to bottom, ${color}, #121212 88%)`,
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          visibility: open ? 'visible' : 'hidden',
          transition: `transform .35s cubic-bezier(.2,.8,.2,1), visibility 0s linear ${open ? '0s' : '.35s'}`,
        }}>
        <div className="flex items-center justify-between">
          <button onClick={() => setOpen(false)} aria-label="Close now playing" className="p-1 active:scale-90 transition-transform"><Icon n="down" s={30} /></button>
          <span className="text-sm font-semibold">Now playing</span>
          <span className="w-8" />
        </div>
        <Art src={t.art} seed={t.title} cls="w-full aspect-square rounded-lg shadow-2xl" />
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><h2 className="text-2xl font-bold truncate">{t.title}</h2><p className="text-white/70 truncate">{t.artist}</p></div>
          <button onClick={() => toggleLike(t)} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} className={`p-2 active:scale-90 transition-transform ${liked ? 'text-accent' : ''}`}><Icon n="heart" s={28} fill={liked} /></button>
        </div>
        <div>
          <input type="range" aria-label="Seek" className="w-full accent-white" min={0} max={d || 1} step={0.5} value={Math.min(pos, d || 1)} onChange={e => (engine.el.currentTime = +e.target.value)} />
          <div className="flex justify-between text-xs text-white/70"><span>{fmt(pos)}</span><span>{fmt(d)}</span></div>
        </div>
        <div className="flex items-center justify-between px-1">
          <button className={`${ctl} ${shuffle ? 'text-accent' : ''}`} aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}><Icon n="shuffle" s={26} /></button>
          <button className={ctl} aria-label="Previous" onClick={prev}><Icon n="prev" s={34} /></button>
          <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center active:scale-90 hover:scale-105 transition-transform"><Icon n={playing ? 'pause' : 'play'} s={32} /></button>
          <button className={ctl} aria-label="Next" onClick={next}><Icon n="next" s={34} /></button>
          <button className={`${ctl} relative ${repeat !== 'off' ? 'text-accent' : ''}`} aria-label={`Repeat ${repeat}`} onClick={cycleRepeat}>
            <Icon n="repeat" s={26} />{repeat === 'one' && <span className="absolute top-1 right-1 text-[10px] font-bold">1</span>}</button>
        </div>
        <label className="flex items-center gap-3 text-sm text-white/70">Volume
          <input type="range" aria-label="Volume" className="flex-1 accent-white" min={0} max={1} step={0.01} value={settings.volume} onChange={e => set({ volume: +e.target.value })} /></label>
      </div>

      <div className="fixed inset-x-0 z-30 px-2" style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="relative flex items-center gap-3 rounded-lg px-2 pt-3 pb-2 overflow-hidden text-white shadow-lg" style={{ background: color }}>
          <div className="absolute top-0 inset-x-0 h-[3px] bg-white/25"><div className="h-full bg-white" style={{ width: `${pct}%` }} /></div>
          <button className="flex items-center gap-3 flex-1 min-w-0 text-left active:opacity-80 transition-opacity" onClick={() => setOpen(true)} aria-label="Open now playing">
            <Art src={t.art} seed={t.title} cls="w-11 h-11 rounded" />
            <span className="min-w-0"><b className="block truncate text-sm">{t.title}</b><span className="block truncate text-xs text-white/70">{t.artist}</span></span>
          </button>
          <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="p-2 active:scale-90 hover:scale-110 transition-transform"><Icon n={playing ? 'pause' : 'play'} s={28} /></button>
        </div>
      </div>
    </>
  )
}

function BottomNav() {
  const items: [string, string, string][] = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/library', 'library', 'Your Library'], ['/settings', 'settings', 'Settings']]
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-40 flex backdrop-blur-xl"
      style={{ background: 'color-mix(in srgb, var(--bg) 96%, transparent)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {items.map(([to, icon, label]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex-1 h-16 flex flex-col items-center justify-center gap-1 text-[11px] active:scale-90 transition-transform ${isActive ? 'text-fg font-semibold' : 'text-mute'}`}>
          {({ isActive }) => (<><Icon n={icon} s={26} fill={isActive && icon === 'home'} />{label}</>)}
        </NavLink>))}
    </nav>
  )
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
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'SELECT') return
      if (e.code === 'Space') { e.preventDefault(); ref.current.toggle() }
      if (e.code === 'ArrowRight' && e.shiftKey) ref.current.next()
      if (e.code === 'ArrowLeft' && e.shiftKey) ref.current.prev()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  return (
    <div className="min-h-screen pb-44">
      <main className="px-4 pt-4 max-w-2xl mx-auto">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/library" element={<Library />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/personalization" element={<Personalization />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Player />
      <BottomNav />
    </div>
  )
}
