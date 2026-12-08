import { useEffect, useState } from 'react'
import { AudiusSource, type AudiusArtist } from './api'
import { useStore } from './store'
import type { Playlist, Track } from './types'

const fmt = (n: number) => {
  const s = Number(n) || 0
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
const SHAPE = { square: 'rounded-none', rounded: 'rounded-lg', circle: 'rounded-full' } as const
const EMPTY_TRACKS: Track[] = []
const EMPTY_LISTS: Playlist[] = []

export function TrackRow({ t, list, i, onRemove }: { t: Track; list: Track[]; i: number; onRemove?: () => void }) {
  const queue = useStore(s => s.queue) ?? EMPTY_TRACKS
  const idx = useStore(s => s.idx)
  const play = useStore(s => s.play)
  const playlists = useStore(s => s.playlists) ?? EMPTY_LISTS
  const addToPlaylist = useStore(s => s.addToPlaylist)
  const cover = useStore(s => s.settings?.cover)
  const cur = queue[idx]?.id === t.id
  const shape = SHAPE[cover ?? 'rounded'] ?? SHAPE.rounded
  return (
    <li className="flex items-center gap-2 p-1 hover:bg-card rounded">
      <button className="flex-1 min-w-0 text-left flex items-center gap-3 p-1" onClick={() => play(i, list)} aria-label={`Play ${t.title} by ${t.artist}`}>
        {t.art ? <img src={t.art} alt="" className={`w-10 h-10 object-cover ${shape}`} />
          : <span className={`w-10 h-10 bg-card flex items-center justify-center ${shape}`}>♪</span>}
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${cur ? 'text-accent font-semibold' : ''}`}>{t.title}</span>
          <span className="block truncate text-sm text-mute">{t.artist}</span>
        </span>
        <span className="text-mute text-sm">{fmt(t.duration)}</span>
      </button>
      <select aria-label="Add to playlist" value="" className="bg-card text-mute w-14 p-1 rounded"
        onChange={e => { if (e.target.value) addToPlaylist(e.target.value, t) }}>
        <option value="">＋</option>
        {playlists.length === 0 && <option disabled>Create a playlist first</option>}
        {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {onRemove && (
        <button onClick={onRemove} aria-label={`Remove ${t.title}`} className="px-2 text-red-400 hover:text-red-300">✕</button>
      )}
    </li>
  )
}

export function Library() {
  const tracks = useStore(s => s.tracks) ?? EMPTY_TRACKS
  const addFiles = useStore(s => s.addFiles)
  const removeTrack = useStore(s => s.removeTrack)
  return (
    <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles([...e.dataTransfer.files]) }}>
      <h1 className="text-5xl font-black tracking-tight mb-4">Your Library</h1>
      <label className="card inline-block cursor-pointer mb-6">Add audio files
        <input type="file" accept="audio/*" multiple hidden onChange={e => e.target.files && addFiles([...e.target.files])} /></label>
      {tracks.length === 0 && <p className="text-mute">No local files yet. Use Search to stream music.</p>}
      <ul>{tracks.map((t, i) => (
        <TrackRow key={t.id} t={t} list={tracks} i={i} onRemove={() => removeTrack(t.id)} />
      ))}</ul>
    </div>
  )
}

export function Search() {
  const error = useStore(s => s.error)
  const [q, setQ] = useState('')
  const [tracks, setTracks] = useState<Track[]>([])
  const [artists, setArtists] = useState<AudiusArtist[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [heading, setHeading] = useState('Tracks')

  useEffect(() => {
    if (q.trim().length < 2) { setTracks([]); setArtists([]); setBusy(false); return }
    let dead = false
    setBusy(true)
    const h = setTimeout(async () => {
      try {
        const [t, a] = await Promise.all([AudiusSource.search(q), AudiusSource.searchArtists(q)])
        if (!dead) {
          setTracks(Array.isArray(t) ? t : [])
          setArtists(Array.isArray(a) ? a : [])
          setErr(''); setHeading('Tracks')
        }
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

  return (
    <div>
      <h1 className="text-5xl font-black tracking-tight mb-4">Search</h1>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Songs, artists…" aria-label="Search" autoFocus
        className="w-full bg-card p-3 rounded-full mb-4" />
      {(err || error) && <p className="text-red-400 mb-3 break-all">{err || error}</p>}
      {busy && <p className="text-mute mb-3">Searching…</p>}
      {artists.length > 0 && <>
        <h2 className="text-xl font-bold mb-2">Artists</h2>
        <div className="flex gap-3 overflow-x-auto pb-3 mb-4">{artists.map(a => (
          <button key={a.id} onClick={() => openArtist(a)} className="card w-28 shrink-0 text-center">
            {a.img ? <img src={a.img} alt="" className="w-20 h-20 rounded-full object-cover mx-auto mb-2" />
              : <div className="w-20 h-20 rounded-full bg-bg mx-auto mb-2" />}
            <span className="block truncate text-sm">{a.name}</span>
            <span className="block text-xs text-mute">{(a.followers ?? 0).toLocaleString()} followers</span>
          </button>))}</div></>}
      {tracks.length > 0 && <><h2 className="text-xl font-bold mb-2">{heading}</h2>
        <ul>{tracks.map((t, i) => <TrackRow key={t.id} t={t} list={tracks} i={i} />)}</ul></>}
      {!busy && q.trim().length >= 2 && tracks.length === 0 && artists.length === 0 && !err && <p className="text-mute">No results.</p>}
    </div>
  )
}

export function Playlists() {
  const playlists = useStore(s => s.playlists) ?? EMPTY_LISTS
  const error = useStore(s => s.error)
  const createPlaylist = useStore(s => s.createPlaylist)
  const deletePlaylist = useStore(s => s.deletePlaylist)
  const removeFromPlaylist = useStore(s => s.removeFromPlaylist)
  const play = useStore(s => s.play)
  const [name, setName] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const p = playlists.find(x => x.id === open)
  const pTracks = p?.tracks ?? EMPTY_TRACKS

  if (p) return (
    <div>
      <button onClick={() => setOpen(null)} className="text-mute mb-2">← All playlists</button>
      <h1 className="text-5xl font-black tracking-tight mb-4">{p.name}</h1>
      {error && <p className="text-red-400 mb-3 break-all">{error}</p>}
      <div className="flex gap-2 mb-4">
        <button disabled={pTracks.length === 0} onClick={() => play(0, pTracks)} className="px-4 py-2 rounded-full bg-accent text-black disabled:opacity-40">▶ Play</button>
        <button onClick={() => { deletePlaylist(p.id); setOpen(null) }} className="px-4 py-2 rounded-full border border-mute">Delete</button>
      </div>
      {pTracks.length === 0 && <p className="text-mute">Empty. Add tracks from Search with the ＋ button.</p>}
      <ul>{pTracks.map((t, i) => <TrackRow key={t.id} t={t} list={pTracks} i={i} onRemove={() => removeFromPlaylist(p.id, t.id)} />)}</ul>
    </div>
  )

  return (
    <div>
      <h1 className="text-5xl font-black tracking-tight mb-4">Playlists</h1>
      <div className="flex gap-2 mb-6">
        <input value={name} onChange={e => setName(e.target.value)} placeholder="New playlist name" aria-label="New playlist name" className="flex-1 bg-card p-3 rounded" />
        <button onClick={() => { if (name.trim()) { createPlaylist(name.trim()); setName('') } }} className="px-4 rounded bg-accent text-black">Create</button>
      </div>
      {playlists.length === 0 && <p className="text-mute">No playlists yet.</p>}
      <ul className="space-y-2">{playlists.map(x => (
        <li key={x.id}><button onClick={() => setOpen(x.id)} className="card w-full text-left">
          <b>{x.name}</b><span className="block text-sm text-mute">{(x.tracks ?? []).length} tracks</span></button></li>))}</ul>
    </div>
  )
}
