import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { engine, BANDS } from './audio'
import { useStore } from './store'
import { LocalFileSource } from './sources'
import { Art, Home, Icon, LIKED, Library, Search, SettingsPage, fmt, toggleLike, useColor, useLiked } from './Browse'
import type { Settings } from './types'

const THEMES: Record<string, string[]> = {
  dark: ['#121212', '#1c1c1f', '#f4f4f5', '#a7a7ad'],
  light: ['#f6f6f8', '#ffffff', '#111111', '#666666'],
  oled: ['#000000', '#0c0c0c', '#f4f4f5', '#8a8a93'],
}
const PAD: Record<string, string> = { compact: '.5rem', comfortable: '1rem', spacious: '1.5rem' }
const DENS: Record<string, number> = { compact: 0.75, comfortable: 1, spacious: 1.3 }

function Slider({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex items-center gap-3 py-1"><span className="w-44 text-sm shrink-0">{label}</span><input type="range" className="flex-1 accent-[var(--accent)]" {...p} /></label>
}
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card mb-4"><h2 className="text-xl font-bold mb-2">{title}</h2>{children}</section>
}
function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="w-full flex items-center justify-between gap-4 py-2 text-left rounded transition-colors hov">
      <span><span className="block text-sm">{label}</span>{desc && <span className="block text-xs text-mute">{desc}</span>}</span>
      <span className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${checked ? 'bg-accent' : 'bg-white/20'}`}>
        <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  )
}
function Choice<K extends keyof Settings>({ k, opts }: { k: K; opts: Settings[K][] }) {
  const value = useStore(s => s.settings[k])
  const set = useStore(s => s.set)
  return (
    <div className="flex flex-wrap gap-2 py-1">{opts.map(o => (
      <button key={String(o)} onClick={() => set({ [k]: o } as Partial<Settings>)} aria-pressed={value === o}
        className={`px-3 py-1 rounded-full border transition-colors ${value === o ? 'bg-accent text-black border-transparent' : 'border-mute hov'}`}>{String(o)}</button>))}</div>
  )
}
function SubPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="md:max-w-3xl">
      <Link to="/settings" className="inline-flex items-center gap-1 text-mute hover:text-fg transition-colors mb-3"><Icon n="back" s={20} />Settings</Link>
      <h1 className="text-2xl font-bold mb-4">{title}</h1>
      {children}
    </div>
  )
}

function AccountPage() {
  const profiles = useStore(s => s.profiles)
  const activeProfile = useStore(s => s.activeProfile)
  const useProfile = useStore(s => s.useProfile)
  const saveProfile = useStore(s => s.saveProfile)
  const settings = useStore(s => s.settings)
  const set = useStore(s => s.set)
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const exportProfile = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings, profiles }, null, 2)], { type: 'application/json' }))
    a.download = 'tunes-profile.json'
    a.click()
  }
  const importProfile = async (f: File) => {
    try {
      const j = JSON.parse(await f.text())
      if (j?.settings) set(j.settings)
      if (Array.isArray(j?.profiles)) useStore.setState({ profiles: j.profiles })
      setMsg('Profile imported.')
    } catch { setMsg('That file could not be imported.') }
  }
  return (
    <SubPage title="Account & Profile">
      <Group title="Listening profiles">
        <p className="text-sm text-mute mb-3">A profile remembers your theme, equalizer and playback settings. Tap one to switch.</p>
        <div className="flex flex-wrap gap-2 mb-3">{profiles.map(p => (
          <button key={p.id} onClick={() => useProfile(p.id)} aria-pressed={p.id === activeProfile}
            className={`px-3 py-1 rounded-full border transition-colors ${p.id === activeProfile ? 'bg-accent text-black border-transparent' : 'border-mute hov'}`}>{p.name}</button>))}</div>
        <div className="flex flex-wrap gap-2">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="New profile name" aria-label="New profile name" className="bg-bg p-2 rounded flex-1 min-w-[10rem]" />
          <button onClick={() => { if (name.trim()) { saveProfile(name.trim()); setName('') } }} className="px-3 py-2 rounded bg-accent text-black font-semibold active:scale-95 transition-transform">Save current settings</button>
        </div>
      </Group>
      <Group title="Import & export">
        <p className="text-sm text-mute mb-3">Back up your settings and profiles to a file, or restore them on another device.</p>
        <div className="flex gap-2">
          <button onClick={exportProfile} className="px-3 py-1.5 border border-mute rounded transition-colors hov">Export JSON</button>
          <label className="px-3 py-1.5 border border-mute rounded cursor-pointer transition-colors hov">Import JSON<input hidden type="file" accept=".json" onChange={e => e.target.files && importProfile(e.target.files[0])} /></label>
        </div>
        {msg && <p className="text-sm text-mute mt-3" role="status">{msg}</p>}
      </Group>
    </SubPage>
  )
}

function AppearancePage() {
  const s = useStore(st => st.settings)
  const set = useStore(st => st.set)
  return (
    <SubPage title="Appearance">
      <Group title="Look">
        <p className="text-sm text-mute">Theme</p><Choice k="theme" opts={['dark', 'light', 'oled']} />
        <label className="flex items-center gap-3 py-2"><span className="w-44 text-sm">Accent color</span><input type="color" value={s.accent} onChange={e => set({ accent: e.target.value })} /></label>
        <p className="text-sm text-mute">Cover art shape</p><Choice k="cover" opts={['square', 'rounded', 'circle']} />
      </Group>
      <Group title="Layout">
        <p className="text-sm text-mute">Density (spacing of rows and sections)</p><Choice k="density" opts={['compact', 'comfortable', 'spacious']} />
        <Slider label={`Corner radius ${s.radius}px`} min={0} max={24} value={s.radius} onChange={e => set({ radius: +e.target.value })} />
        <Slider label={`Font size ${s.fontSize}px`} min={12} max={22} value={s.fontSize} onChange={e => set({ fontSize: +e.target.value })} />
        <Slider label={`Sidebar width ${s.sidebarWidth}px`} min={200} max={360} step={5} value={s.sidebarWidth} onChange={e => set({ sidebarWidth: +e.target.value })} />
        <p className="text-xs text-mute">Sidebar width only affects screens wider than a tablet.</p>
      </Group>
    </SubPage>
  )
}

function PlaybackPage() {
  const s = useStore(st => st.settings)
  const set = useStore(st => st.set)
  return (
    <SubPage title="Playback">
      <Group title="Sound">
        <Slider label={`Volume ${Math.round(s.volume * 100)}%`} min={0} max={1} step={0.01} value={s.volume} onChange={e => set({ volume: +e.target.value })} />
        <Slider label={`Speed ${s.speed.toFixed(2)}x`} min={0.5} max={2} step={0.05} value={s.speed} onChange={e => set({ speed: +e.target.value })} />
        <Slider label={`Crossfade ${s.crossfade}s`} min={0} max={12} step={1} value={s.crossfade} onChange={e => set({ crossfade: +e.target.value })} />
        <p className="text-xs text-mute">Crossfade is saved but doesn't change playback yet.</p>
      </Group>
      <Group title="Queue">
        <Toggle label="Autoplay similar" desc="When the queue ends, keep playing tracks by the same artist." checked={s.autoplay} onChange={v => set({ autoplay: v })} />
      </Group>
      <Group title="Equalizer">
        <p className="text-sm text-mute">10-band equalizer (dB). Your settings are saved in profiles, but they don't change the sound yet.</p>
        <div className="flex gap-2 items-end h-40 mt-2">{BANDS.map((f, i) => (
          <label key={f} className="flex flex-col items-center text-xs gap-1">
            <input type="range" min={-12} max={12} value={s.eq[i]} aria-label={`${f} Hz`}
              onChange={e => { const eq = [...s.eq]; eq[i] = +e.target.value; set({ eq }) }}
              style={{ writingMode: 'vertical-lr', direction: 'rtl', height: 110 }} />{f >= 1000 ? f / 1000 + 'k' : f}</label>))}</div>
        <button onClick={() => set({ eq: Array(10).fill(0) })} className="mt-2 px-3 py-1 border border-mute rounded transition-colors hov">Flat</button>
      </Group>
    </SubPage>
  )
}

function ContentPage() {
  const s = useStore(st => st.settings)
  const set = useStore(st => st.set)
  const opt = (v: 'deezer' | 'jamendo', label: string, desc: string) => (
    <button key={v} role="radio" aria-checked={s.searchPreference === v} onClick={() => set({ searchPreference: v })}
      className={`w-full flex items-center gap-3 p-3 rounded-lg text-left border transition-colors ${s.searchPreference === v ? 'border-accent' : 'border-transparent hov'}`}>
      <span className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${s.searchPreference === v ? 'border-accent' : 'border-mute'}`}>
        {s.searchPreference === v && <span className="w-2.5 h-2.5 rounded-full bg-accent" />}</span>
      <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-mute">{desc}</span></span>
    </button>
  )
  return (
    <SubPage title="Content">
      <Group title="Explicit content">
        <Toggle label="Show explicit content" desc="Turn off to hide tracks marked explicit in search, rows and playlists." checked={s.showExplicit} onChange={v => set({ showExplicit: v })} />
      </Group>
      <Group title="Search source">
        <div role="radiogroup" aria-label="Search source">
          {opt('deezer', '30s Previews', 'Mainstream music. Playlists, albums and artists. 30-second previews.')}
          {opt('jamendo', 'Full tracks', 'Independent music. Complete songs, songs only.')}
        </div>
        <p className="text-xs text-mute mt-2">You can also switch this from the toggle beside the search bar.</p>
      </Group>
    </SubPage>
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
      if (cur && cur.source === 'local' && !(cur.duration > 0) && isFinite(d) && d > 0) {
        LocalFileSource.updateDuration(cur.id, d).catch(() => { /* ignore */ })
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
  const ctl = 'p-2 rounded-full transition-colors hover:bg-white/10 active:scale-90'
  const seek = (v: number) => { try { engine.el.currentTime = v } catch { /* ignore */ } }

  return (
    <>
      <div className="fixed inset-0 md:left-[var(--sbw)] md:bottom-[88px] z-50 overflow-y-auto text-white"
        aria-hidden={!open}
        style={{
          background: `linear-gradient(to bottom, ${color}, #121212 88%)`,
          transform: open ? 'translateY(0)' : 'translateY(100%)',
          visibility: open ? 'visible' : 'hidden',
          transition: `transform .35s cubic-bezier(.2,.8,.2,1), visibility 0s linear ${open ? '0s' : '.35s'}`,
        }}>
        <div className="flex flex-col gap-5 p-6 max-w-md mx-auto w-full">
          <div className="flex items-center justify-between">
            <button onClick={() => setOpen(false)} aria-label="Close now playing" className="p-1 rounded-full transition-colors hover:bg-white/10 active:scale-90"><Icon n="down" s={30} /></button>
            <span className="text-sm font-semibold">Now playing</span>
            <span className="w-8" />
          </div>
          <Art src={t.art} seed={t.title} cls="w-full aspect-square rounded-lg shadow-2xl" />
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><h2 className="text-2xl font-bold truncate">{t.title}</h2><p className="text-white/70 truncate">{t.artist}</p></div>
            <button onClick={() => toggleLike(t)} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} className={`p-2 rounded-full transition-colors hover:bg-white/10 active:scale-90 ${liked ? 'text-accent' : ''}`}><Icon n="heart" s={28} fill={liked} /></button>
          </div>
          <div>
            <input type="range" aria-label="Seek" className="w-full accent-white" min={0} max={d || 1} step={0.5} value={Math.min(pos, d || 1)} onChange={e => seek(+e.target.value)} />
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
      </div>

      <div className="md:hidden fixed inset-x-0 z-30 px-2" style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="relative flex items-center gap-3 rounded-lg px-2 pt-3 pb-2 overflow-hidden text-white shadow-lg" style={{ background: color }}>
          <div className="absolute top-0 inset-x-0 h-[3px] bg-white/25"><div className="h-full bg-white" style={{ width: `${pct}%` }} /></div>
          <button className="flex items-center gap-3 flex-1 min-w-0 text-left active:opacity-80 transition-opacity" onClick={() => setOpen(true)} aria-label="Open now playing">
            <Art src={t.art} seed={t.title} cls="w-11 h-11 rounded" />
            <span className="min-w-0"><b className="block truncate text-sm">{t.title}</b><span className="block truncate text-xs text-white/70">{t.artist}</span></span>
          </button>
          <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="p-2 rounded-full transition-colors hover:bg-white/10 active:scale-90"><Icon n={playing ? 'pause' : 'play'} s={28} /></button>
        </div>
      </div>

      <div className="hidden md:flex fixed bottom-0 right-0 z-40 items-center gap-4 px-4 h-[88px] border-t border-white/10"
        style={{ left: 'var(--sbw)', background: 'var(--bg)' }}>
        <div className="flex items-center gap-3 w-1/4 min-w-0">
          <button onClick={() => setOpen(o => !o)} aria-label="Open now playing" className="shrink-0 active:scale-95 transition-transform"><Art src={t.art} seed={t.title} cls="w-14 h-14 rounded" /></button>
          <div className="min-w-0"><b className="block truncate text-sm">{t.title}</b><span className="block truncate text-xs text-mute">{t.artist}</span></div>
          <button onClick={() => toggleLike(t)} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} className={`p-1.5 rounded-full shrink-0 transition-colors hover:bg-white/10 active:scale-90 ${liked ? 'text-accent' : 'text-mute'}`}><Icon n="heart" s={20} fill={liked} /></button>
        </div>
        <div className="flex-1 flex flex-col items-center gap-1 max-w-xl">
          <div className="flex items-center gap-3">
            <button className={`${ctl} ${shuffle ? 'text-accent' : 'text-mute'}`} aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}><Icon n="shuffle" s={20} /></button>
            <button className={ctl} aria-label="Previous" onClick={prev}><Icon n="prev" s={24} /></button>
            <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center active:scale-90 hover:scale-105 transition-transform"><Icon n={playing ? 'pause' : 'play'} s={22} /></button>
            <button className={ctl} aria-label="Next" onClick={next}><Icon n="next" s={24} /></button>
            <button className={`${ctl} relative ${repeat !== 'off' ? 'text-accent' : 'text-mute'}`} aria-label={`Repeat ${repeat}`} onClick={cycleRepeat}>
              <Icon n="repeat" s={20} />{repeat === 'one' && <span className="absolute top-0 right-0 text-[10px] font-bold">1</span>}</button>
          </div>
          <div className="flex items-center gap-2 w-full text-xs text-mute">
            <span className="w-10 text-right">{fmt(pos)}</span>
            <input type="range" aria-label="Seek" className="flex-1 accent-[var(--accent)]" min={0} max={d || 1} step={0.5} value={Math.min(pos, d || 1)} onChange={e => seek(+e.target.value)} />
            <span className="w-10">{fmt(d)}</span>
          </div>
        </div>
        <div className="w-1/4 flex items-center justify-end gap-2 text-mute">
          <Icon n="volume" s={20} />
          <input type="range" aria-label="Volume" className="w-28 accent-[var(--accent)]" min={0} max={1} step={0.01} value={settings.volume} onChange={e => set({ volume: +e.target.value })} />
        </div>
      </div>
    </>
  )
}

function BottomNav() {
  const items: [string, string, string][] = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/library', 'library', 'Your Library'], ['/settings', 'settings', 'Settings']]
  return (
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-40 flex backdrop-blur-xl"
      style={{ background: 'color-mix(in srgb, var(--bg) 96%, transparent)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {items.map(([to, icon, label]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex-1 h-16 flex flex-col items-center justify-center gap-1 text-[11px] active:scale-90 transition-colors ${isActive ? 'text-fg font-semibold' : 'text-mute hover:text-fg'}`}>
          {({ isActive }) => (<><Icon n={icon} s={26} fill={isActive && icon === 'home'} />{label}</>)}
        </NavLink>))}
    </nav>
  )
}

function Brand({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-accent"><Icon n="note" s={size === 'lg' ? 28 : 24} /></span>
      <div>
        <div className={`font-black tracking-tight leading-none ${size === 'lg' ? 'text-2xl' : 'text-xl'}`}>Tunes</div>
        <div className="mt-1 text-xs text-mute uppercase tracking-widest leading-none">By Simitris</div>
      </div>
    </div>
  )
}

function Sidebar() {
  const nav = useNavigate()
  const playlists = useStore(s => s.playlists) ?? []
  const items: [string, string, string][] = [['/', 'home', 'Home'], ['/search', 'search', 'Search'], ['/library', 'library', 'Your Library'], ['/settings', 'settings', 'Settings']]
  const list = [...playlists].sort((a, b) => Number(b.name === LIKED) - Number(a.name === LIKED))
  return (
    <aside aria-label="Sidebar" className="hidden md:flex fixed top-0 left-0 bottom-0 z-30 flex-col gap-2 p-2" style={{ width: 'var(--sbw)' }}>
      <nav aria-label="Main" className="card !p-3 flex flex-col gap-1">
        <div className="px-3 py-2"><Brand /></div>
        {items.map(([to, icon, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-4 px-3 py-2 rounded-md font-semibold transition-colors ${isActive ? 'text-fg bg-white/10' : 'text-mute hover:text-fg hover:bg-white/5'}`}>
            <Icon n={icon} s={24} />{label}
          </NavLink>))}
      </nav>
      <section aria-label="Playlists" className="card !p-3 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-2 py-1 mb-1">
          <h2 className="font-semibold text-mute">Playlists</h2>
          <button aria-label="Create playlist" onClick={() => nav('/library', { state: { adding: true } })} className="p-1 rounded-full text-mute transition-colors hover:text-fg hover:bg-white/10 active:scale-90"><Icon n="plus" s={22} /></button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {list.length === 0 && <p className="px-2 py-3 text-sm text-mute">Playlists you save or create show up here.</p>}
          {list.map(p => (
            <button key={p.id} onClick={() => nav('/library', { state: { open: p.id } })} className="w-full flex items-center gap-3 p-2 rounded-md text-left transition-colors hover:bg-white/10">
              <Art src={p.tracks?.[0]?.art} seed={p.name} heart={p.name === LIKED} cls="w-12 h-12 rounded" />
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block truncate text-xs text-mute">Playlist · {(p.tracks ?? []).length} tracks</span></span>
            </button>))}
        </div>
      </section>
    </aside>
  )
}

export default function App() {
  const { settings: s, load, toggle, next, prev } = useStore()
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const r = document.documentElement.style
    const [bg, card, fg, mute] = THEMES[s.theme] ?? THEMES.dark
    r.setProperty('--bg', bg); r.setProperty('--card', card); r.setProperty('--fg', fg); r.setProperty('--mute', mute)
    r.setProperty('--accent', s.accent); r.setProperty('--r', s.radius + 'px'); r.setProperty('--fs', s.fontSize + 'px')
    r.setProperty('--pad', PAD[s.density] ?? PAD.comfortable)
    r.setProperty('--dens', String(DENS[s.density] ?? 1))
    r.setProperty('--sbw', (s.sidebarWidth || 250) + 'px')
    try { engine.el.volume = s.volume } catch { /* ignore */ }
  }, [s])
  const ref = useRef({ toggle, next, prev }); ref.current = { toggle, next, prev }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.code === 'Space') { e.preventDefault(); ref.current.toggle() }
      if (e.code === 'ArrowRight' && e.shiftKey) ref.current.next()
      if (e.code === 'ArrowLeft' && e.shiftKey) ref.current.prev()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="md:ml-[var(--sbw)]">
        <main className="px-4 md:px-8 pt-4 md:pt-6 pb-44 md:pb-32 mx-auto w-full max-w-2xl md:max-w-6xl">
          <header className="md:hidden mb-4"><Brand size="sm" /></header>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/library" element={<Library />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/account" element={<AccountPage />} />
            <Route path="/settings/appearance" element={<AppearancePage />} />
            <Route path="/settings/playback" element={<PlaybackPage />} />
            <Route path="/settings/content" element={<ContentPage />} />
            <Route path="/personalization" element={<Navigate to="/settings" replace />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
      </div>
      <Player />
      <BottomNav />
    </div>
  )
}
