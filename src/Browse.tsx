import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { DeezerSource, JamendoSource, type SearchArtist, type SearchList } from './api'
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
  back: 'M19 12H5M12 5l-7 7 7 7',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M4 6h16M4 12h16M4 18h16',
  sort: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4',
  plus: 'M12 5v14M5 12h14',
  plusCircle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  note: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  shuffle: 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  repeat: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0',
  device: 'M4 5h8v14H4zM15 8h5v11h-5z',
  download: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v8M8 12l4 4 4-4',
  bars: 'M5 20V10M12 20V4M19 20v-7',
  ad: 'M3 5h18v14H3zM7 14h10',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.01',
  pin: 'M15 4l5 5-3 1-3 3 1 4-2 2-3-5-5 5-1-1 5-5-5-3 2-2 4 1 3-3z',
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
const grad = (s: string) => `linear-gradient(135deg,hsl(${hue(s)} 55% 42%),hsl(${(hue(s) + 50) % 360} 55% 22%))`
const LIKED_GRAD = 'linear-gradient(135deg,#450af5,#8e8ee5 55%,#c4efd9)'
export const LIKED = 'Liked Songs'
const SURF = 'color-mix(in srgb, var(--fg) 12%, var(--bg))'
const NO_T: Track[] = []
const NO_P: Playlist[] = []

export function useColor(src?: string, seed = '') {
  const fb = `hsl(${hue(seed)} 45% 26%)`
  const [c, setC] = useState(fb)
  useEffect(() => {
    setC(fb)
    if (!src) return
    let dead = false
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.onload = () => {
      try {
        const N = 24
        const cv = document.createElement('canvas')
        cv.width = cv.height = N
        const x = cv.getContext('2d')!
        x.drawImage(im, 0, 0, N, N)
        const d = x.getImageData(0, 0, N, N).data
        let sx = 0, sy = 0, ss = 0, w = 0
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn
          if (mx < 0.15) continue
          const s = mx ? df / mx : 0
          const wt = s * s * mx + 0.001
          let h = 0
          if (df) { h = mx === r ? ((g - b) / df) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4; h *= 60 }
          const rad = (h * Math.PI) / 180
          sx += Math.cos(rad) * wt; sy += Math.sin(rad) * wt; ss += s * wt; w += wt
        }
        if (!w || dead) return
        const avgS = ss / w
        if (avgS < 0.12) { setC('hsl(0 0% 22%)'); return }
        const hh = ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360
        const sat = Math.min(0.8, Math.max(0.3, avgS))
        setC(`hsl(${hh | 0} ${(sat * 100) | 0}% 26%)`)
      } catch { /* keep fallback color */ }
    }
    im.src = src
    return () => { dead = true }
  }, [src, seed])
  return c
}

export function Art({ src, seed, cls, heart }: { src?: string; seed: string; cls: string; heart?: boolean }) {
  return src
    ? <img src={src} alt="" className={`${cls} object-cover shrink-0`} />
    : <div className={`${cls} shrink-0 flex items-center justify-center text-white`} style={{ background: heart ? LIKED_GRAD : grad(seed) }}>
        <Icon n={heart ? 'heart' : 'note'} s={heart ? 28 : 24} fill={heart} />
      </div>
}

function Avatar() {
  return <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-black shrink-0" style={{ background: '#b49bc8' }}>S</div>
}

export function toggleLike(t: Track) {
  const st = useStore.getState()
  let p = st.playlists.find(x => x.name === LIKED)
  if (!p) { st.createPlaylist(LIKED); p = useStore.getState().playlists.find(x => x.name === LIKED) }
  if (!p) return
  if (p.tracks.some(x => x.id === t.id)) st.removeFromPlaylist(p.id, t.id)
  else st.addToPlaylist(p.id, t)
}
export function useLiked(t?: Track) {
  const playlists = useStore(s => s.playlists) ?? NO_P
  return !!t && !!playlists.find(p => p.name === LIKED)?.tracks.some(x => x.id === t.id)
}

const RK = 'tunes-recents'
function loadRecents(): Track[] {
  try { const v = JSON.parse(localStorage.getItem(RK) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
function saveRecents(l: Track[]) { try { localStorage.setItem(RK, JSON.stringify(l.slice(0, 20))) } catch { /* ignore */ } }

function ExplicitBadge() {
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 mr-1.5 rounded-sm text-[11px] font-bold shrink-0"
      style={{ background: 'color-mix(in srgb, var(--fg) 60%, transparent)', color: 'var(--bg)' }} aria-label="Explicit">E</span>
  )
}
function SourceBadge({ t }: { t: Track }) {
  if (t.source !== 'deezer' && t.source !== 'jamendo') return null
  return (
    <span className="mr-1.5 px-1.5 rounded text-[10px] font-bold leading-4 shrink-0" style={{ background: SURF, color: 'var(--fg)' }}
      aria-label={t.source === 'deezer' ? '30 second preview' : 'Full track'}>{t.source === 'deezer' ? '30s' : 'Full'}</span>
  )
}

export function TrackRow({ t, list, i, onRemove, onPlayed }: { t: Track; list: Track[]; i: number; onRemove?: () => void; onPlayed?: () => void }) {
  const queue = useStore(s => s.queue) ?? NO_T
  const idx = useStore(s => s.idx)
  const play = useStore(s => s.play)
  const playlists = useStore(s => s.playlists) ?? NO_P
  const addToPlaylist = useStore(s => s.addToPlaylist)
  const cur = queue[idx]?.id === t.id
  const liked = useLiked(t)
  return (
    <li className="flex items-center gap-1 py-1.5">
      <button className="flex-1 min-w-0 text-left flex items-center gap-3 active:opacity-70 transition-opacity"
        onClick={() => { play(i, list); onPlayed?.() }} aria-label={`Play ${t.title} by ${t.artist}`}>
        <Art src={t.art} seed={t.title} cls="w-14 h-14 rounded" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-base ${cur ? 'text-accent font-semibold' : ''}`}>{t.title}</span>
          <span className="flex items-center text-sm text-mute min-w-0">{t.explicit && <ExplicitBadge />}<SourceBadge t={t} /><span className="truncate">{t.artist}</span></span>
        </span>
      </button>
      <button onClick={() => toggleLike(t)} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked}
        className={`p-2 active:scale-90 transition-transform ${liked ? 'text-accent' : 'text-mute'}`}><Icon n="heart" s={20} fill={liked} /></button>
      <select aria-label="Add to playlist" value="" className="bg-transparent text-mute w-9 p-1"
        onChange={e => { if (e.target.value) addToPlaylist(e.target.value, t) }}>
        <option value="">＋</option>
        {playlists.length === 0 && <option disabled>Create a playlist first</option>}
        {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {onRemove && <button onClick={onRemove} aria-label={`Remove ${t.title}`} className="px-2 text-red-400 active:scale-90 transition-transform">✕</button>}
    </li>
  )
}

function Pills({ items, value, onChange, lead }: { items: string[]; value: string; onChange: (v: string) => void; lead?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      {lead}
      <div className="flex gap-2 overflow-x-auto flex-1 -mr-4 pr-4">{items.map(p => (
        <button key={p} onClick={() => onChange(p)} aria-pressed={value === p}
          className={`px-4 py-2 rounded-full text-[15px] shrink-0 font-medium active:scale-95 transition-transform ${value === p ? 'bg-accent text-black' : ''}`}
          style={value === p ? undefined : { background: SURF }}>{p}</button>))}</div>
    </div>
  )
}

function Row({ title, tracks }: { title: string; tracks: Track[] }) {
  const play = useStore(s => s.play)
  return (
    <section className="mb-7">
      <h2 className="text-2xl font-bold tracking-tight mb-3">{title}</h2>
      <div className="flex gap-4 overflow-x-auto -mx-4 px-4 pb-2">{tracks.map((t, i) => (
        <button key={t.id} onClick={() => play(i, tracks)} className="w-40 shrink-0 text-left active:scale-95 hover:scale-[1.02] transition-transform" aria-label={`Play ${t.title}`}>
          <Art src={t.art} seed={t.title} cls="w-40 h-40 rounded-md" />
          <span className="block truncate text-sm font-semibold mt-2">{t.title}</span>
          <span className="block truncate text-sm text-mute">{t.artist}</span>
        </button>))}</div>
    </section>
  )
}

const FALLBACK_ROWS: { title: string; tracks: Track[] }[] = [
  { title: 'Made for you', tracks: [
    { id: 'fallback:1', title: 'Chill Vibes', artist: 'Deezer', album: 'Preview', duration: 30, source: 'deezer', previewUrl: '', art: '' },
    { id: 'fallback:2', title: 'Lo-fi Beats', artist: 'Deezer', album: 'Preview', duration: 30, source: 'deezer', previewUrl: '', art: '' },
    { id: 'fallback:3', title: 'Summer Hits', artist: 'Deezer', album: 'Preview', duration: 30, source: 'deezer', previewUrl: '', art: '' }
  ]}
]

function useRows(defs: [string, string][]) {
  const [rows, setRows] = useState<{ title: string; tracks: Track[] }[]>([])
  useEffect(() => {
    let dead = false
    Promise.all(defs.map(async ([title, q]) => ({ title, tracks: await DeezerSource.search(q).catch(() => NO_T) })))
      .then(r => { if (!dead) {
        const filtered = r.filter(x => x.tracks.length)
        if (filtered.length === 0) setRows(FALLBACK_ROWS)
        else setRows(filtered)
      }})
      .catch(() => { if (!dead) setRows(FALLBACK_ROWS) })
    return () => { dead = true }
  }, [])
  return rows
}

function Chip({ name, art, heart, onClick }: { name: string; art?: string; heart?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-3 rounded-md overflow-hidden text-left active:scale-95 hover:brightness-125 transition-all" style={{ background: SURF }}>
      <Art src={art} seed={name} heart={heart} cls="w-14 h-14" />
      <span className="text-sm font-bold pr-2 line-clamp-2">{name}</span>
    </button>
  )
}

export function Home() {
  const nav = useNavigate()
  const playlists = useStore(s => s.playlists) ?? NO_P
  const play = useStore(s => s.play)
  const [pill, setPill] = useState('All')
  const rows = useRows([['Albums featuring songs you like', 'album'], ['Made for you', 'chill'], ['Jump back in', 'lofi']])
  const openLiked = () => {
    let p = playlists.find(x => x.name === LIKED)
    if (!p) { useStore.getState().createPlaylist(LIKED); p = useStore.getState().playlists.find(x => x.name === LIKED) }
    nav('/library', { state: { open: p?.id } })
  }
  const sc: { key: string; name: string; art?: string; heart?: boolean; go: () => void }[] = [
    { key: 'liked', name: LIKED, heart: true, go: openLiked },
    ...playlists.filter(p => p.name !== LIKED).map(p => ({ key: p.id, name: p.name, art: p.tracks?.[0]?.art, go: () => nav('/library', { state: { open: p.id } }) })),
    ...loadRecents().map(t => ({ key: 'r' + t.id, name: t.title, art: t.art, go: () => play(0, [t]) })),
  ].slice(0, 8)
  return (
    <div>
      <Pills items={['All', 'Music', 'Podcasts']} value={pill} onChange={setPill} lead={<Avatar />} />
      {pill === 'Podcasts' ? <p className="text-mute py-8">No podcasts here yet. Music comes from Deezer and Jamendo.</p> : <>
        <div className="grid grid-cols-2 gap-2 mb-8">{sc.map(c => <Chip key={c.key} name={c.name} art={c.art} heart={c.heart} onClick={c.go} />)}</div>
        {pill === 'All' && (
          <div className="relative rounded-3xl overflow-hidden mb-9 px-6 py-12 text-center" style={{ background: '#1b1b1b' }}>
            <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 55% at 0% 0%, rgba(90,175,40,.55), transparent 60%), radial-gradient(140% 70% at 50% 135%, #3b82f6 0%, #e0409a 38%, transparent 68%)' }} />
            <div className="relative">
              <h2 className="text-3xl font-black tracking-tight" style={{ color: '#c8f169' }}>Find your next favorite</h2>
              <p className="mt-2 mb-8" style={{ color: '#d8f58a' }}>Previews from Deezer, full tracks from Jamendo.</p>
              <button onClick={() => nav('/search')} className="px-6 py-3 rounded-full bg-white text-black font-bold active:scale-95 hover:scale-105 transition-transform">Let's go</button>
            </div>
          </div>)}
        {rows.map(r => <Row key={r.title} title={r.title} tracks={r.tracks} />)}
      </>}
    </div>
  )
}

const CATS: [string, string][] = [
  ['Music', '#dc148c'], ['Podcasts', '#006450'], ['Audiobooks', '#1e3264'], ['Live Events', '#8400e7'], ['Made For You', '#8d67ab'],
]
const TAGS: [string, string][] = [['#slowed', '#1f2a44'], ['#relaxing ambient', '#1d4ed8'], ['#phonk', '#7c2d12'], ['#lofi', '#3f6212']]
const QUERY: Record<string, string> = { Music: 'pop', Podcasts: 'podcast', Audiobooks: 'audiobook', 'Live Events': 'live', 'Made For You': 'chill' }
const PILLS = ['Playlists', 'Songs', 'Albums', 'Podcasts', 'New', 'Artists', 'Jamendo'] as const
type Pill = (typeof PILLS)[number]

function RecentRow({ t, onPlay, onRemove }: { t: Track; onPlay: () => void; onRemove: () => void }) {
  const liked = useLiked(t)
  return (
    <li className="flex items-center gap-3 py-2">
      <button onClick={onPlay} className="flex-1 min-w-0 flex items-center gap-4 text-left active:opacity-70 transition-opacity" aria-label={`Play ${t.title}`}>
        <Art src={t.art} seed={t.title} cls="w-14 h-14 rounded" />
        <span className="min-w-0">
          <span className="block truncate text-lg">{t.title}</span>
          <span className="block truncate text-sm text-mute">Song · {t.artist}</span>
        </span>
      </button>
      <button onClick={() => toggleLike(t)} aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'} aria-pressed={liked}
        className={`p-2 active:scale-90 transition-transform ${liked ? 'text-accent' : 'text-mute'}`}><Icon n={liked ? 'check' : 'plusCircle'} s={26} /></button>
      <button onClick={onRemove} aria-label="Remove from recents" className="p-2 text-mute active:scale-90 transition-transform"><Icon n="x" s={26} /></button>
    </li>
  )
}

type Item =
  | { k: 'song'; t: Track }
  | { k: 'list'; p: SearchList }
  | { k: 'artist'; a: SearchArtist }

function mix(groups: Item[][], sizes: number[]): Item[] {
  const out: Item[] = []
  const pos = groups.map(() => 0)
  let more = true
  while (more && out.length < 80) {
    more = false
    groups.forEach((g, gi) => {
      const take = g.slice(pos[gi], pos[gi] + sizes[gi])
      if (take.length) { out.push(...take); pos[gi] += take.length; more = true }
    })
  }
  return out
}
const itemTime = (i: Item) =>
  i.k === 'song' ? i.t.recency ?? (Date.parse(i.t.created ?? '') || 0) : i.k === 'list' ? i.p.recency ?? 0 : 0
const kindLabel = (l: SearchList) =>
  l.kind === 'playlist' ? 'Playlist' : l.kind === 'ep' ? `EP · ${l.artist}` : l.kind === 'single' ? `Single · ${l.artist}` : `Album · ${l.artist}`

function ResultRow({ item, saved, onOpen, onMenu, onToggle }: { item: Item; saved: boolean; onOpen: () => void; onMenu: () => void; onToggle: () => void }) {
  let title = '', sub = '', art: string | undefined, explicit = false
  if (item.k === 'song') { title = item.t.title; sub = `Song · ${item.t.artist}`; art = item.t.art; explicit = !!item.t.explicit }
  else if (item.k === 'list') { title = item.p.title; sub = kindLabel(item.p); art = item.p.art }
  else { title = item.a.name; sub = 'Artist'; art = item.a.img }
  return (
    <li className="flex items-center py-2.5">
      <button onClick={onOpen} className="flex-1 min-w-0 flex items-center gap-4 text-left active:opacity-70 transition-opacity" aria-label={`Open ${title}`}>
        <Art src={art} seed={title} cls={`w-16 h-16 ${item.k === 'artist' ? 'rounded-full' : 'rounded-md'}`} />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-snug line-clamp-2 break-words">{title}</span>
          <span className="flex items-center text-sm text-mute mt-0.5 min-w-0">
            {explicit && <ExplicitBadge />}{item.k === 'song' && <SourceBadge t={item.t} />}<span className="truncate">{sub}</span></span>
        </span>
      </button>
      {item.k !== 'artist' && (
        <div className="flex items-center shrink-0">
          {item.k === 'song'
            ? <button onClick={onMenu} aria-label="More options" className="w-11 h-11 flex items-center justify-center text-mute active:scale-90 transition-transform">
                <span className="rotate-90 flex"><Icon n="dots" s={26} /></span></button>
            : <span className="w-11 h-11" aria-hidden="true" />}
          <button onClick={onToggle} aria-label={saved ? 'Saved. Tap to remove' : 'Save to library'} aria-pressed={saved}
            className="w-11 h-11 flex items-center justify-center active:scale-90 transition-transform">
            {saved
              ? <span className="w-7 h-7 rounded-full bg-accent text-black flex items-center justify-center"><Icon n="check" s={18} /></span>
              : <span className="text-mute flex"><Icon n="plusCircle" s={28} /></span>}
          </button>
        </div>)}
    </li>
  )
}

type Detail = { title: string; sub: string; art?: string; tracks: Track[] }

export function Search() {
  const error = useStore(s => s.error)
  const play = useStore(s => s.play)
  const savedLists = useStore(s => s.playlists) ?? NO_P
  const [q, setQ] = useState('')
  const [focus, setFocus] = useState(false)
  const [filter, setFilter] = useState<Pill | null>(null)
  const [tracks, setTracks] = useState<Track[]>([])
  const [artists, setArtists] = useState<SearchArtist[]>([])
  const [lists, setLists] = useState<SearchList[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [menuTrack, setMenuTrack] = useState<Track | null>(null)
  const [recents, setRecents] = useState<Track[]>(loadRecents)
  const source = filter === 'Jamendo' ? 'jamendo' : 'deezer'

  const pushRecent = (t: Track) => setRecents(r => { const n = [t, ...r.filter(x => x.id !== t.id)].slice(0, 20); saveRecents(n); return n })
  const dropRecent = (id: string) => setRecents(r => { const n = r.filter(x => x.id !== id); saveRecents(n); return n })

  useEffect(() => { setTracks([]); setArtists([]); setLists([]) }, [source])

  useEffect(() => {
    if (q.trim().length < 2) { setTracks([]); setArtists([]); setLists([]); setBusy(false); return }
    let dead = false
    setBusy(true)
    const h = setTimeout(async () => {
      try {
        if (source === 'jamendo') {
          const t = await JamendoSource.search(q)
          if (!dead) { setTracks(t); setArtists([]); setLists([]); setErr('') }
        } else {
          const [t, a, pl, al] = await Promise.all([
            DeezerSource.search(q),
            DeezerSource.searchArtists(q).catch(() => [] as SearchArtist[]),
            DeezerSource.searchPlaylists(q).catch(() => [] as SearchList[]),
            DeezerSource.searchAlbums(q).catch(() => [] as SearchList[]),
          ])
          if (!dead) { setTracks(t); setArtists(a); setLists([...pl, ...al]); setErr('') }
        }
      } catch (e) {
        if (!dead) setErr('Search failed: ' + (e as Error).message)
      } finally {
        if (!dead) setBusy(false)
      }
    }, 350)
    return () => { dead = true; clearTimeout(h) }
  }, [q, source])

  const openList = async (p: SearchList) => {
    try {
      setBusy(true)
      const tr = await DeezerSource.listTracks(p)
      setDetail({ title: p.title, sub: kindLabel(p), art: p.art ?? tr[0]?.art, tracks: tr }); setErr('')
    } catch (e) { setErr('Could not load playlist: ' + (e as Error).message) } finally { setBusy(false) }
  }
  const openArtist = async (a: SearchArtist) => {
    try {
      setBusy(true)
      const tr = await DeezerSource.artistTracks(a.id)
      setDetail({ title: a.name, sub: 'Artist', art: a.img, tracks: tr }); setErr('')
    } catch (e) { setErr('Could not load artist: ' + (e as Error).message) } finally { setBusy(false) }
  }
  const toggleSaveList = async (title: string, getTracks: () => Promise<Track[]>) => {
    const st = useStore.getState()
    const ex = st.playlists.find(x => x.name === title)
    if (ex) { st.deletePlaylist(ex.id); return }
    try { st.importPlaylist(title, await getTracks()) }
    catch (e) { setErr('Could not save playlist: ' + (e as Error).message) }
  }

  const active = focus || q.length > 0
  const searching = q.trim().length >= 2
  const close = () => { setQ(''); setFocus(false); setDetail(null); setFilter(null); (document.activeElement as HTMLElement | null)?.blur() }

  const songItems: Item[] = tracks.map(t => ({ k: 'song', t }))
  const listItems: Item[] = lists.filter(l => l.kind === 'playlist').map(p => ({ k: 'list', p }))
  const albumItems: Item[] = lists.filter(l => l.kind !== 'playlist').map(p => ({ k: 'list', p }))
  const artistItems: Item[] = artists.map(a => ({ k: 'artist', a }))
  const items: Item[] =
    filter === 'Jamendo' ? songItems
      : filter === 'Playlists' ? listItems
        : filter === 'Songs' ? songItems
          : filter === 'Albums' ? albumItems
            : filter === 'Artists' ? artistItems
              : filter === 'New' ? [...songItems, ...albumItems].sort((a, b) => itemTime(b) - itemTime(a))
                : filter === 'Podcasts' ? []
                  : mix([listItems, songItems, albumItems, artistItems], [4, 4, 2, 2])

  const likedTracks = savedLists.find(p => p.name === LIKED)?.tracks ?? NO_T
  const isSaved = (it: Item) =>
    it.k === 'song' ? likedTracks.some(x => x.id === it.t.id)
      : it.k === 'list' ? savedLists.some(x => x.name === it.p.title) : false

  const openItem = (it: Item) => {
    if (it.k === 'song') {
      const list = items.flatMap(x => (x.k === 'song' ? [x.t] : []))
      play(Math.max(0, list.findIndex(x => x.id === it.t.id)), list.length ? list : [it.t])
      pushRecent(it.t)
    } else if (it.k === 'list') openList(it.p)
    else openArtist(it.a)
  }
  const toggleItem = (it: Item) => {
    if (it.k === 'song') toggleLike(it.t)
    else if (it.k === 'list') toggleSaveList(it.p.title, () => DeezerSource.listTracks(it.p))
  }

  const menuActions: [string, () => void][] = []
  if (menuTrack) {
    const t = menuTrack
    const likedNow = likedTracks.some(x => x.id === t.id)
    menuActions.push(['Play', () => { openItem({ k: 'song', t }) }])
    menuActions.push([likedNow ? 'Remove from Liked Songs' : 'Add to Liked Songs', () => toggleLike(t)])
    savedLists.filter(p => p.name !== LIKED).forEach(p => menuActions.push([`Add to ${p.name}`, () => useStore.getState().addToPlaylist(p.id, t)]))
  }

  if (detail) {
    const saved = savedLists.some(x => x.name === detail.title)
    return (
      <div>
        <button onClick={() => setDetail(null)} className="text-mute mb-3 flex items-center gap-1 active:scale-95 transition-transform"><Icon n="back" s={22} /> Back to search</button>
        <div className="flex flex-col items-center mb-5">
          <Art src={detail.art} seed={detail.title} cls="w-52 h-52 rounded-md shadow-2xl" />
          <h1 className="text-2xl font-bold mt-4 text-center">{detail.title}</h1>
          <p className="text-sm text-mute">{detail.sub} · {detail.tracks.length} tracks</p>
        </div>
        {error && <p className="text-red-400 mb-3 break-all">{error}</p>}
        <div className="flex items-center gap-3 mb-4">
          <button disabled={!detail.tracks.length} onClick={() => useStore.getState().playPlaylist(detail.tracks)} aria-label="Play all"
            className="w-14 h-14 rounded-full bg-accent text-black flex items-center justify-center disabled:opacity-40 active:scale-90 hover:scale-105 transition-transform"><Icon n="play" s={28} /></button>
          {detail.sub !== 'Artist' && (
            <button onClick={() => toggleSaveList(detail.title, async () => detail.tracks)} aria-pressed={saved}
              className="px-4 py-2 rounded-full border border-mute active:scale-95 transition-transform">{saved ? 'Saved ✓' : 'Save to library'}</button>)}
        </div>
        {!detail.tracks.length && <p className="text-mute">No playable tracks here.</p>}
        <ul>{detail.tracks.map((t, i) => <TrackRow key={t.id} t={t} list={detail.tracks} i={i} onPlayed={() => pushRecent(t)} />)}</ul>
      </div>
    )
  }

  return (
    <div>
      {!active && <div className="flex items-center gap-3 mb-5"><Avatar /><h1 className="text-2xl font-bold">Search</h1></div>}
      <div className="sticky top-0 z-20 -mx-4 px-4 pt-2 pb-2" style={{ background: 'var(--bg)' }}>
        <div className="flex items-center gap-3 mb-3">
          {active && <button aria-label="Back" onClick={close} className="p-1 active:scale-90 transition-transform"><Icon n="back" s={26} /></button>}
          <label className="flex-1 flex items-center gap-2 px-4 py-3.5 rounded-full transition-colors"
            style={active ? { background: SURF } : { background: '#fff', color: '#000' }}>
            {!active && <Icon n="search" s={24} />}
            <input value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocus(true)} placeholder="What do you want to listen to?" aria-label="Search"
              onKeyDown={e => { if (e.key === 'Enter') (document.activeElement as HTMLElement)?.blur() }}
              className={`flex-1 min-w-0 bg-transparent outline-none text-base font-medium ${active ? 'placeholder:text-mute' : 'placeholder:text-neutral-600'}`} />
            {q && <button onClick={() => setQ('')} aria-label="Clear search" className="opacity-70"><Icon n="x" s={20} /></button>}
          </label>
        </div>
        {searching && <Pills items={[...PILLS]} value={filter ?? ''} onChange={v => setFilter(f => (f === v ? null : (v as Pill)))} />}
        {busy && <p className="text-mute text-sm mb-2">Loading...</p>}
        {(err || error) && <p className="text-red-400 text-sm mb-2 break-all">{err || error}</p>}
      </div>

      {!active && <>
        <div className="grid grid-cols-2 gap-3 mb-8">{CATS.map(([name, c]) => (
          <button key={name} onClick={() => { setFocus(true); setQ(QUERY[name]) }}
            className="relative h-24 rounded-xl p-3 text-left font-bold text-lg overflow-hidden text-white active:scale-95 hover:scale-[1.02] transition-transform"
            style={{ background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 65%, black))` }}>
            {name}
            <span className="absolute -right-2 -bottom-2 w-16 h-16 rounded-lg rotate-[25deg] bg-white/25 flex items-center justify-center"><Icon n="note" s={30} /></span>
          </button>))}</div>
        <h2 className="text-2xl font-bold tracking-tight mb-3">Discover something new</h2>
        <div className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-2 mb-6">{TAGS.map(([tag, c]) => (
          <button key={tag} onClick={() => { setFocus(true); setQ(tag.slice(1)) }}
            className="relative w-40 h-60 shrink-0 rounded-xl overflow-hidden text-left active:scale-95 hover:scale-[1.02] transition-transform"
            style={{ background: `linear-gradient(160deg, ${c}, #0b0b0e)` }}>
            <span className="absolute left-3 bottom-3 font-bold text-white">{tag}</span>
          </button>))}</div>
      </>}

      {active && !searching && <>
        <h2 className="text-2xl font-bold mb-2 mt-2">Recents</h2>
        {recents.length === 0 && <p className="text-mute">Songs you play from search show up here.</p>}
        <ul>{recents.map((t, i) => <RecentRow key={t.id} t={t} onPlay={() => play(i, recents)} onRemove={() => dropRecent(t.id)} />)}</ul>
      </>}

      {searching && filter === 'Podcasts' && <p className="text-mute py-6">There are no podcasts in Deezer or Jamendo. Try Songs, Playlists, Albums or Artists.</p>}
      {searching && filter !== 'Podcasts' && items.length > 0 && <ul>{items.map(it => (
        <ResultRow key={it.k === 'song' ? 's' + it.t.id : it.k === 'list' ? 'p' + it.p.id : 'a' + it.a.id} item={it} saved={isSaved(it)}
          onOpen={() => openItem(it)} onMenu={() => { if (it.k === 'song') setMenuTrack(it.t) }} onToggle={() => toggleItem(it)} />))}</ul>}
      
      {searching && filter !== 'Podcasts' && !busy && items.length === 0 && !err && (
        <div className="text-center py-10">
          <p className="text-lg font-bold mb-2">No results found for "{q}"</p>
          <p className="text-mute text-sm">Please make sure your words are spelled correctly,<br/>or use less or different keywords.</p>
        </div>
      )}

      {menuTrack && (
        <div className="fixed inset-0 z-[60] flex items-end bg-black/60" onClick={() => setMenuTrack(null)}>
          <div className="w-full rounded-t-2xl p-4 pb-8 max-h-[80vh] overflow-y-auto text-white" style={{ background: '#242424' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 pb-3 mb-2 border-b border-white/10">
              <Art src={menuTrack.art} seed={menuTrack.title} cls="w-14 h-14 rounded" />
              <span className="min-w-0"><b className="block truncate">{menuTrack.title}</b><span className="block truncate text-sm text-white/60">{menuTrack.artist}</span></span>
            </div>
            {menuActions.map(([label, fn]) => (
              <button key={label} onClick={() => { fn(); setMenuTrack(null) }} className="w-full text-left py-3 text-base active:opacity-70">{label}</button>))}
            <button onClick={() => setMenuTrack(null)} className="w-full text-left py-3 text-base text-white/60 active:opacity-70">Close</button>
          </div>
        </div>)}
    </div>
  )
}

export function Library() {
  const nav = useNavigate()
  const st = (useLocation().state ?? {}) as { open?: string; pill?: string }
  const playlists = useStore(s => s.playlists) ?? NO_P
  const tracks = useStore(s => s.tracks) ?? NO_T
  const error = useStore(s => s.error)
  const { createPlaylist, deletePlaylist, removeFromPlaylist, removeTrack, addFiles, play } = useStore.getState()
  const [pill, setPill] = useState(st.pill ?? 'Playlists')
  const [open, setOpen] = useState<string | null>(st.open ?? null)
  const [grid, setGrid] = useState(false)
  const [sort, setSort] = useState<'Recents' | 'Alphabetical'>('Recents')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const p = playlists.find(x => x.id === open)

  if (p) {
    const pt = p.tracks ?? NO_T
    return (
      <div>
        <button onClick={() => setOpen(null)} className="text-mute mb-3 flex items-center gap-1 active:scale-95 transition-transform"><Icon n="back" s={22} /> Library</button>
        <div className="flex flex-col items-center mb-5">
          <Art src={pt[0]?.art} seed={p.name} heart={p.name === LIKED} cls="w-52 h-52 rounded-md shadow-2xl" />
          <h1 className="text-2xl font-bold mt-4 text-center">{p.name}</h1>
          <p className="text-sm text-mute">{pt.length} tracks</p>
        </div>
        {error && <p className="text-red-400 mb-3 break-all">{error}</p>}
        <div className="flex items-center gap-3 mb-4">
          <button disabled={!pt.length} onClick={() => play(0, pt)} aria-label="Play playlist"
            className="w-14 h-14 rounded-full bg-accent text-black flex items-center justify-center disabled:opacity-40 active:scale-90 hover:scale-105 transition-transform"><Icon n="play" s={28} /></button>
          <button onClick={() => { deletePlaylist(p.id); setOpen(null) }} className="px-4 py-2 rounded-full border border-mute active:scale-95 transition-transform">Delete</button>
        </div>
        {!pt.length && <p className="text-mute">Empty. Add tracks from Search.</p>}
        <ul>{pt.map((t, i) => <TrackRow key={t.id} t={t} list={pt} i={i} onRemove={() => removeFromPlaylist(p.id, t.id)} />)}</ul>
      </div>
    )
  }

  const list = [...playlists]
  if (sort === 'Alphabetical') list.sort((a, b) => a.name.localeCompare(b.name)); else list.reverse()
  list.sort((a, b) => Number(b.name === LIKED) - Number(a.name === LIKED))

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <Avatar />
        <h1 className="text-2xl font-bold flex-1">Your Library</h1>
        <button aria-label="Search" onClick={() => nav('/search')} className="p-1 active:scale-90 transition-transform"><Icon n="search" s={26} /></button>
        <button aria-label="Create playlist" onClick={() => setAdding(a => !a)} className="p-1 active:scale-90 transition-transform"><Icon n="plus" s={28} /></button>
      </div>
      {adding && (
        <div className="flex gap-2 mb-4">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Playlist name" aria-label="Playlist name" className="flex-1 p-3 rounded-full" style={{ background: SURF }} />
          <button onClick={() => { if (name.trim()) { createPlaylist(name.trim()); setName(''); setAdding(false) } }} className="px-5 rounded-full bg-accent text-black font-semibold active:scale-95 transition-transform">Create</button>
        </div>)}
      <Pills items={['Playlists', 'Local files']} value={pill} onChange={setPill} />
      {pill === 'Playlists' ? <>
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setSort(s => s === 'Recents' ? 'Alphabetical' : 'Recents')} className="flex items-center gap-2 text-sm font-semibold active:opacity-70"><Icon n="sort" s={20} />{sort === 'Recents' ? 'Recents' : 'A–Z'}</button>
          <button onClick={() => setGrid(g => !g)} aria-label={grid ? 'List view' : 'Grid view'} className="active:scale-90 transition-transform"><Icon n={grid ? 'list' : 'grid'} s={24} /></button>
        </div>
        {!list.length && <p className="text-mute">No playlists yet. Tap + to create one.</p>}
        <div className={grid ? 'grid grid-cols-2 gap-4' : ''}>{list.map(x => (
          <button key={x.id} onClick={() => setOpen(x.id)}
            className={grid ? 'text-left active:scale-95 transition-transform' : 'flex items-center gap-4 py-2.5 w-full text-left active:opacity-70 transition-opacity'}>
            <Art src={x.tracks?.[0]?.art} seed={x.name} heart={x.name === LIKED} cls={grid ? 'w-full aspect-square rounded-md' : 'w-16 h-16 rounded-md'} />
            <span className={`min-w-0 ${grid ? 'block mt-2' : ''}`}>
              <span className="block text-lg leading-tight truncate">{x.name}</span>
              <span className="flex items-center gap-1.5 text-sm text-mute mt-0.5">
                {x.name === LIKED && <span className="text-accent"><Icon n="pin" s={14} fill /></span>}
                Playlist · {(x.tracks ?? []).length} tracks</span>
            </span>
          </button>))}</div>
      </> : <>
        <label className="inline-block rounded-full px-5 py-2.5 mb-4 cursor-pointer font-medium active:scale-95 transition-transform" style={{ background: SURF }}>Add audio files
          <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" multiple hidden onChange={e => e.target.files && addFiles([...e.target.files])} /></label>
        {!tracks.length && <p className="text-mute">No local files yet.</p>}
        <ul>{tracks.map((t, i) => <TrackRow key={t.id} t={t} list={tracks} i={i} onRemove={() => removeTrack(t.id)} />)}</ul>
      </>}
    </div>
  )
}

export function SettingsPage() {
  const nav = useNavigate()
  const [msg, setMsg] = useState('')
  const rows: [string, string, string, string][] = [
    ['user', 'Account', 'Profiles · Import and export', '/personalization'],
    ['shield', 'Parental controls', 'Explicit content', 'Explicit-content filters are not available yet.'],
    ['note', 'Content and display', 'Theme · Accent · Cover art', '/personalization'],
    ['lock', 'Privacy and social', 'Private session · Saved data', 'Everything is stored on this device. No account, no tracking.'],
    ['play', 'Playback', 'Speed · Equalizer', '/personalization'],
    ['bell', 'Notifications', 'Push · Email', 'This app sends no notifications.'],
    ['device', 'Apps and devices', 'Connected apps', 'Nothing to connect yet.'],
    ['download', 'Data-saving and offline', 'Downloads', 'Offline downloads are not available yet.'],
    ['bars', 'Media quality', 'Streaming quality', 'Deezer gives 30-second previews. Jamendo gives full tracks.'],
    ['ad', 'Advertising', 'Ads', 'There are no ads in this app.'],
    ['info', 'About and support', 'Version · Sources', 'Tunes plays Deezer previews and Jamendo tracks.'],
  ]
  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <button aria-label="Back" onClick={() => nav(-1)} className="p-1 active:scale-90 transition-transform"><Icon n="back" s={26} /></button>
        <h1 className="text-base font-bold">Settings</h1>
        <span className="w-9" />
      </div>
      {rows.map(([icon, label, sub, act]) => (
        <button key={label} className="w-full flex items-center gap-5 py-3 text-left active:opacity-70 transition-opacity"
          onClick={() => act.startsWith('/') ? nav(act) : setMsg(act)}>
          <Icon n={icon} s={26} />
          <span className="flex-1 min-w-0"><span className="block text-lg">{label}</span><span className="block text-sm text-mute truncate">{sub}</span></span>
        </button>))}
      {msg && <p className="mt-4 rounded-lg p-3 text-sm" style={{ background: SURF }}>{msg}</p>}
    </div>
  )
}
