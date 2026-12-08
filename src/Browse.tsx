import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AudiusSource, type AudiusArtist } from './api'
import { useStore } from './store'
import type { Playlist, Track } from './types'

const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5.2-5.2',
  library: 'M4 4v16M9 4v16M14 6l5 14',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  play: 'M6 4l14 8-14 8z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  next: 'M5 4l10 8-10 8zM19 5v14',
  prev: 'M19 4L9 12l10 8zM5 5v14',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z',
  chevron: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M4 6h16M4 12h16M4 18h16',
  sort: 'M3 6h18M6 12h12M10 18h4',
  plus: 'M12 5v14M5 12h14',
  note: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  shuffle: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  repeat: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
}
const FILLED = ['play', 'pause', 'next', 'prev']
export function Icon({ n, s = 24, fill }: { n: string; s?: number; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={s} height={s} fill={fill || FILLED.includes(n) ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n] ?? P.note} />
    </svg>
  )
}

export const fmt = (n: number) => {
  const s = Number(n) || 0
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
const hue = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
const grad = (s: string) => `linear-gradient(135deg,hsl(${hue(s)} 60% 45%),hsl(${(hue(s) + 50) % 360} 60% 25%))`
const LIKED = 'Liked Songs'
const NO_T: Track[] = []
const NO_P: Playlist[] = []

export function Art({ src, seed, cls, heart }: { src?: string; seed: string; cls: string; heart?: boolean }) {
  return src
    ? <img src={src} alt="" className={`${cls} object-cover shrink-0`} />
    : <div className={`${cls} shrink-0 flex items-center justify-center text-white`}
        style={{ background: heart ? 'linear-gradient(135deg,#4f2bff,#a8c0ff)' : grad(seed) }}>
        <Icon n={heart ? 'heart' : 'note'} fill={heart} />
      </div>
}

function toggleLike(t: Track) {
  const st = useStore.getState()
  let p = st.playlists.find(x => x.name === LIKED)
  if (!p) { st.createPlaylist(LIKED); p = useStore.getState().playlists.find(x => x.name === LIKED) }
  if (!p) return
  if (p.tracks.some(x => x.id === t.id)) st.removeFromPlaylist(p.id, t.id)
  else st.addToPlaylist(p.id, t)
}

export function TrackRow({ t, list, i, onRemove }: { t: Track; list: Track[]; i: number; onRemove?: () => void }) {
  const queue = useStore(s => s.queue) ?? NO_T
  const idx = useStore(s => s.idx)
  const play = useStore(s => s.play)
  const playlists = useStore(s => s.playlists) ?? NO_P
  const addToPlaylist = useStore(s => s.addToPlaylist)
  const cur = queue[idx]?.id === t.id
  const liked = !!playlists.find(p => p.name === LIKED)?.tracks.some(x => x.id === t.id)
  return (
    <li className="flex items-center gap-1 py-1">
      <button className="flex-1 min-w-0 text-left flex items-center gap-3" onClick={() => play(i, list)} aria-label={`Play ${t.title} by ${t.artist}`}>
        <Art src={t.art} seed={t.title} cls="w-12 h-12 rounded" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${cur ? 'text-accent font-semibold' : ''}`}>{t.title}</span>
          <span className="block truncate text-sm text-mute">{t.artist} · {fmt(t.duration)}</span>
        </span>
      </button>
      <button onClick={() => toggleLike(t)} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked}
        className={`p-2 ${liked ? 'text-accent' : 'text-mute'}`}><Icon n="heart" s={20} fill={liked} /></button>
      <select aria-label="Add to playlist" value="" className="bg-transparent text-mute w-9 p-1"
        onChange={e => { if (e.target.value) addToPlaylist(e.target.value, t) }}>
        <option value="">＋</option>
        {playlists.length === 0 && <option disabled>Create a playlist first</option>}
        {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {onRemove && <button onClick={onRemove} aria-label={`Remove ${t.title}`} className="px-2 text-red-400">✕</button>}
    </li>
  )
}

function Pills({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-3 -mx-4 px-4">{items.map(p => (
      <button key={p} onClick={() => onChange(p)} aria-pressed={value === p}
        className={`px-4 py-1.5 rounded-full text-sm shrink-0 ${value === p ? 'bg-accent text-black font-semibold' : 'bg-card'}`}>{p}</button>))}</div>
  )
}

function Row({ title, tracks }: { title: string; tracks: Track[] }) {
  const play = useStore(s => s.play)
  return (
    <section className="mb-6">
      <h2 className="text-xl font-bold mb-3">{title}</h2>
      <div className="flex gap-4 overflow-x-auto -mx-4 px-4 pb-2">{tracks.map((t, i) => (
        <button key={t.id} onClick={() => play(i, tracks)} className="w-36 shrink-0 text-left" aria-label={`Play ${t.title}`}>
          <Art src={t.art} seed={t.title} cls="w-36 h-36 rounded" />
          <span className="block truncate text-sm font-semibold mt-2">{t.title}</span>
          <span className="block truncate text-xs text-mute">{t.artist}</span>
        </button>))}</div>
    </section>
  )
}

function useRows(defs: [string, string][]) {
  const [rows, setRows] = useState<{ title: string; tracks: Track[] }[]>([])
  useEffect(() => {
    let dead = false
    Promise.all(defs.map(async ([title, q]) => ({ title, tracks: await AudiusSource.search(q).catch(() => NO_T) })))
      .then(r => { if (!dead) setRows(r.filter(x => x.tracks.length)) })
    return () => { dead = true }
  }, [])
  return rows
}

export function Home() {
  const nav = useNavigate()
  const playlists = useStore(s => s.playlists) ?? NO_P
  const [pill, setPill] = useState('All')
  const rows = useRows([['Lo-fi to focus', 'lofi'], ['Electronic picks', 'electronic'], ['Hip hop heat', 'hip hop']])
  const liked = playlists.find(p => p.name === LIKED)
  const others = playlists.filter(p => p.name !== LIKED).slice(0, 5)
  const openLiked = () => {
    let p = liked
    if (!p) { useStore.getState().createPlaylist(LIKED); p = useStore.getState().playlists.find(x => x.name === LIKED) }
    nav('/library', { state: { open: p?.id } })
  }
  const Chip = ({ name, art, heart, onClick }: { name: string; art?: string; heart?: boolean; onClick: () => void }) => (
    <button onClick={onClick} className="flex items-center gap-3 rounded bg-card overflow-hidden text-left">
      <Art src={art} seed={name} heart={heart} cls="w-14 h-14" />
      <span className="text-sm font-semibold pr-2 line-clamp-2">{name}</span>
    </button>
  )
  return (
    <div>
      <Pills items={['All', 'Music', 'Podcasts']} value={pill} onChange={setPill} />
      {pill === 'Podcasts' ? <p className="text-mute py-8">No podcasts here yet. Music streaming comes from Audius.</p> : <>
        <div className="grid grid-cols-2 gap-2 mb-6">
          <Chip name={LIKED} heart onClick={openLiked} />
          {others.map(p => <Chip key={p.id} name={p.name} art={p.tracks[0]?.art} onClick={() => nav('/library', { state: { open: p.id } })} />)}
          <Chip name="Local files" onClick={() => nav('/library', { state: { pill: 'Local files' } })} />
        </div>
        {pill === 'All' && (
          <div className="rounded-xl p-5 mb-6" style={{ background: 'linear-gradient(135deg,#7b2ff7,#f107a3 60%,#ff7a18)' }}>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">New for you</p>
            <h2 className="text-2xl font-black text-white my-1">Find your next favorite song</h2>
            <p className="text-sm text-white/90 mb-4">Stream free music from Audius.</p>
            <button onClick={() => nav('/search')} className="px-5 py-2 rounded-full bg-white text-black font-bold">Start searching</button>
          </div>)}
        {rows.map(r => <Row key={r.title} title={r.title} tracks={r.tracks} />)}
      </>}
    </div>
  )
}

const CATS: [string, string, string][] = [
  ['Music', '#e8115b', 'pop'], ['Podcasts', '#1e3264', 'podcast'],
  ['Audiobooks', '#8d67ab', 'audiobook'], ['Live Events', '#ba5d07', 'live'],
]

export function Search() {
  const error = useStore(s => s.error)
  const [q, setQ] = useState('')
  const [tracks, setTracks] = useState<Track[]>([])
  const [artists, setArtists] = useState<AudiusArtist[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [heading, setHeading] = useState('Tracks')
  const discover = useRows([['Discover something new', 'chill']])

  useEffect(() => {
    if (q.trim().length < 2) { setTracks([]); setArtists([]); setBusy(false); return }
    let dead = false
    setBusy(true)
    const h = setTimeout(async () => {
      try {
        const [t, a] = await Promise.all([AudiusSource.search(q), AudiusSource.searchArtists(q)])
        if (!dead) { setTracks(Array.isArray(t) ? t : []); setArtists(Array.isArray(a) ? a : []); setErr(''); setHeading('Tracks') }
      } catch (e) {
        if (!dead) setErr('Search failed: ' + (e as Error).message)
      } finally {
        if (!dead) setBusy(false)
      }
    }, 350)
    return () => { dead = true; clearTimeout(h) }
  }, [q])

  const openArtist = async (a: AudiusArtist) => {
    try {
      const t = await AudiusSource.artistTracks(a.id)
      setTracks(Array.isArray(t) ? t : []); setHeading(`Tracks by ${a.name}`); setErr('')
    } catch (e) { setErr('Could not load artist: ' + (e as Error).message) }
  }
  const searching = q.trim().length >= 2

  return (
    <div>
      <h1 className="text-2xl font-bold mb-3">Search</h1>
      <div className="flex items-center gap-2 bg-white text-black rounded-md px-3 py-2.5 mb-4">
        <Icon n="search" s={22} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="What do you want to listen to?" aria-label="Search"
          className="flex-1 bg-transparent outline-none font-medium placeholder:text-neutral-600" />
        {q && <button onClick={() => setQ('')} aria-label="Clear search" className="text-neutral-600">✕</button>}
      </div>
      {(err || error) && <p className="text-red-400 mb-3 break-all">{err || error}</p>}
      {busy && <p className="text-mute mb-3">Searching…</p>}
      {!searching && <>
        <h2 className="text-base font-bold mb-3">Start browsing</h2>
        <div className="grid grid-cols-2 gap-3 mb-6">{CATS.map(([name, color, query]) => (
          <button key={name} onClick={() => setQ(query)} className="relative h-24 rounded-lg p-3 text-left font-bold text-lg overflow-hidden text-white" style={{ background: color }}>
            {name}
            <span className="absolute -right-3 -bottom-3 rotate-[25deg] opacity-40"><Icon n="note" s={64} /></span>
          </button>))}</div>
        {discover.map(r => <Row key={r.title} title={r.title} tracks={r.tracks} />)}
      </>}
      {searching && artists.length > 0 && <>
        <h2 className="text-xl font-bold mb-2">Artists</h2>
        <div className="flex gap-4 overflow-x-auto pb-3 mb-4 -mx-4 px-4">{artists.map(a => (
          <button key={a.id} onClick={() => openArtist(a)} className="w-24 shrink-0 text-center">
            <Art src={a.img} seed={a.name} cls="w-24 h-24 rounded-full mb-2" />
            <span className="block truncate text-sm">{a.name}</span>
          </button>))}</div></>}
      {searching && tracks.length > 0 && <><h2 className="text-xl font-bold mb-2">{heading}</h2>
        <ul>{tracks.map((t, i) => <TrackRow key={t.id} t={t} list={tracks} i={i} />)}</ul></>}
      {searching && !busy && tracks.length === 0 && artists.length === 0 && !err && <p className="text-mute">No results.</p>}
    </div>
  )
}

export function Library() {
  const st = (useLocation().state ?? {}) as { open?: string; pill?: string }
  const playlists = useStore(s => s.playlists) ?? NO_P
  const tracks = useStore(s => s.tracks) ?? NO_T
  const error = useStore(s => s.error)
  const { createPlaylist, deletePlaylist, removeFromPlaylist, removeTrack, addFiles, play } = useStore.getState()
  const [pill, setPill] = useState(st.pill ?? 'Playlists')
  const [open, setOpen] = useState<string | null>(st.open ?? null)
  const [grid, setGrid] = useState(false)
  const [sort, setSort] = useState<'Recents' | 'A–Z'>('Recents')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const p = playlists.find(x => x.id === open)

  if (p) {
    const pt = p.tracks ?? NO_T
    return (
      <div>
        <button onClick={() => setOpen(null)} className="text-mute mb-3 flex items-center gap-1"><Icon n="down" s={20} /> Library</button>
        <div className="flex flex-col items-center mb-4">
          <Art src={pt[0]?.art} seed={p.name} heart={p.name === LIKED} cls="w-48 h-48 rounded shadow-xl" />
          <h1 className="text-2xl font-bold mt-4 text-center">{p.name}</h1>
          <p className="text-sm text-mute">{pt.length} tracks</p>
        </div>
        {error && <p className="text-red-400 mb-3 break-all">{error}</p>}
        <div className="flex gap-2 mb-4">
          <button disabled={!pt.length} onClick={() => play(0, pt)} className="px-6 py-2 rounded-full bg-accent text-black font-bold disabled:opacity-40">Play</button>
          <button onClick={() => { deletePlaylist(p.id); setOpen(null) }} className="px-4 py-2 rounded-full border border-mute">Delete</button>
        </div>
        {!pt.length && <p className="text-mute">Empty. Add tracks from Search.</p>}
        <ul>{pt.map((t, i) => <TrackRow key={t.id} t={t} list={pt} i={i} onRemove={() => removeFromPlaylist(p.id, t.id)} />)}</ul>
      </div>
    )
  }

  const list = [...playlists]
  if (sort === 'A–Z') list.sort((a, b) => a.name.localeCompare(b.name)); else list.reverse()
  list.sort((a, b) => Number(b.name === LIKED) - Number(a.name === LIKED))

  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-full bg-accent text-black font-bold flex items-center justify-center">T</div>
        <h1 className="text-2xl font-bold flex-1">Your Library</h1>
        <button aria-label="Create playlist" onClick={() => setAdding(a => !a)}><Icon n="plus" /></button>
      </div>
      {adding && (
        <div className="flex gap-2 mb-3">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Playlist name" aria-label="Playlist name" className="flex-1 bg-card p-2 rounded" />
          <button onClick={() => { if (name.trim()) { createPlaylist(name.trim()); setName(''); setAdding(false) } }} className="px-4 rounded bg-accent text-black font-semibold">Create</button>
        </div>)}
      <Pills items={['Playlists', 'Local files']} value={pill} onChange={setPill} />
      {pill === 'Playlists' ? <>
        <div className="flex items-center justify-between mb-3 text-sm">
          <button onClick={() => setSort(s => s === 'Recents' ? 'A–Z' : 'Recents')} className="flex items-center gap-2"><Icon n="sort" s={18} />{sort}</button>
          <button onClick={() => setGrid(g => !g)} aria-label={grid ? 'List view' : 'Grid view'}><Icon n={grid ? 'list' : 'grid'} s={20} /></button>
        </div>
        {!list.length && <p className="text-mute">No playlists yet. Tap + to create one.</p>}
        <div className={grid ? 'grid grid-cols-2 gap-4' : ''}>{list.map(x => (
          <button key={x.id} onClick={() => setOpen(x.id)} className={grid ? 'text-left' : 'flex items-center gap-3 py-2 w-full text-left'}>
            <Art src={x.tracks?.[0]?.art} seed={x.name} heart={x.name === LIKED} cls={grid ? 'w-full aspect-square rounded' : 'w-16 h-16 rounded'} />
            <span className={grid ? 'block mt-2' : ''}>
              <span className="block font-semibold truncate">{x.name}</span>
              <span className="block text-sm text-mute">Playlist · {(x.tracks ?? []).length} tracks</span>
            </span>
          </button>))}</div>
      </> : <>
        <label className="inline-block bg-card rounded-full px-4 py-2 mb-4 cursor-pointer">Add audio files
          <input type="file" accept="audio/*" multiple hidden onChange={e => e.target.files && addFiles([...e.target.files])} /></label>
        {!tracks.length && <p className="text-mute">No local files yet.</p>}
        <ul>{tracks.map((t, i) => <TrackRow key={t.id} t={t} list={tracks} i={i} onRemove={() => removeTrack(t.id)} />)}</ul>
      </>}
    </div>
  )
}

export function SettingsPage() {
  const nav = useNavigate()
  const [msg, setMsg] = useState('')
  const rows: [string, string, string, string | null][] = [
    ['user', 'Account', 'Profiles and import/export', '/personalization'],
    ['shield', 'Parental controls', 'Explicit content filter', '/personalization'],
    ['eye', 'Content and display', 'Theme, accent, density, cover art', '/personalization'],
    ['play', 'Playback', 'Speed, volume, equalizer', '/personalization'],
    ['lock', 'Privacy and social', 'Saved data on this device', null],
  ]
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      {rows.map(([icon, label, sub, to]) => (
        <button key={label} className="w-full flex items-center gap-4 py-3 text-left"
          onClick={() => to ? nav(to) : setMsg('Everything is stored only on this device. There is no account or tracking.')}>
          <Icon n={icon} /><span className="flex-1"><span className="block font-semibold">{label}</span><span className="block text-sm text-mute">{sub}</span></span>
          <Icon n="chevron" s={18} />
        </button>))}
      {msg && <p className="mt-4 card text-sm">{msg}</p>}
    </div>
  )
}
