import { create } from 'zustand'
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware'
import { openDB } from 'idb'
import { engine } from './audio'
import { DeezerSource } from './api'
import { dbp, LocalFileSource } from './sources'
import type { Playlist, Profile, Repeat, Settings, Track } from './types'

export const GENERIC_ERROR = 'Something went wrong. Please try again.'

const idbStorage: StateStorage = {
  getItem: async k => (await (await dbp).get('kv', k)) ?? null,
  setItem: async (k, v) => { await (await dbp).put('kv', v, k) },
  removeItem: async k => { await (await dbp).delete('kv', k) },
}

const dlDb = openDB('tunes-dl', 1, {
  upgrade(d) {
    d.createObjectStore('audio')
    d.createObjectStore('meta')
  },
})
dlDb.catch(() => undefined)

async function fetchAudio(url: string): Promise<{ buf: ArrayBuffer; mime: string }> {
  const tries = [
    url,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  ]
  let last: unknown = new Error('download failed')
  for (const u of tries) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 60000)
    try {
      const r = await fetch(u, { signal: ctrl.signal })
      if (!r.ok) throw new Error('bad status')
      const type = r.headers.get('content-type') ?? ''
      if (type.includes('json') || type.includes('html')) throw new Error('not audio')
      const buf = await r.arrayBuffer()
      if (buf.byteLength < 2048) throw new Error('empty file')
      return { buf, mime: type.startsWith('audio/') ? type : 'audio/mpeg' }
    } catch (e) {
      last = e
    } finally {
      clearTimeout(timer)
    }
  }
  throw last
}

const base: Settings = {
  theme: 'dark', accent: '#1db954', density: 'comfortable', radius: 10, fontSize: 16, cover: 'rounded',
  speed: 1, volume: 0.8, eq: Array(10).fill(0),
  showExplicit: true, crossfade: 0, autoplay: true, sidebarWidth: 250, searchPreference: 'deezer',
}
const presets: Profile[] = [
  { id: 'focus', name: 'Focus', settings: { ...base, eq: [0, 0, 0, 1, 2, 2, 1, 0, 0, 0] } },
  { id: 'workout', name: 'Workout', settings: { ...base, accent: '#ff5722', eq: [5, 4, 2, 0, 0, 1, 2, 3, 3, 2] } },
  { id: 'night', name: 'Late Night', settings: { ...base, theme: 'oled', volume: 0.4, eq: [2, 2, 1, 0, 0, 0, -1, -2, -2, -3] } },
]

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const num = (v: unknown, d: number, lo: number, hi: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}
const fixSettings = (s: unknown): Settings => {
  const m = { ...base, ...((s && typeof s === 'object' ? s : {}) as Partial<Settings>) }
  if (!Array.isArray(m.eq) || m.eq.length !== 10) m.eq = Array(10).fill(0)
  if (!['dark', 'light', 'oled'].includes(m.theme)) m.theme = 'dark'
  if (!['compact', 'comfortable', 'spacious'].includes(m.density)) m.density = 'comfortable'
  if (!['square', 'rounded', 'circle'].includes(m.cover)) m.cover = 'rounded'
  if (typeof m.accent !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(m.accent)) m.accent = base.accent
  m.radius = num(m.radius, 10, 0, 24)
  m.fontSize = num(m.fontSize, 16, 12, 22)
  m.speed = num(m.speed, 1, 0.5, 2)
  m.volume = num(m.volume, 0.8, 0, 1)
  m.crossfade = num(m.crossfade, 0, 0, 12)
  m.sidebarWidth = num(m.sidebarWidth, 250, 200, 360)
  m.showExplicit = m.showExplicit !== false
  m.autoplay = m.autoplay !== false
  m.searchPreference = m.searchPreference === 'jamendo' ? 'jamendo' : 'deezer'
  return m
}
const fixTrack = (t: any): Track | null =>
  t && typeof t === 'object' && typeof t.id === 'string'
    ? { ...t, title: t.title ?? 'Untitled', artist: t.artist ?? 'Unknown artist', album: t.album ?? '', duration: Number(t.duration) || 0 }
    : null
const fixPlaylists = (v: unknown): Playlist[] =>
  arr<any>(v)
    .filter(p => p && typeof p.id === 'string')
    .map(p => ({ id: p.id, name: p.name ?? 'Playlist', tracks: arr<any>(p.tracks).map(fixTrack).filter((t): t is Track => !!t) }))

interface S {
  tracks: Track[]; queue: Track[]; idx: number; playing: boolean; repeat: Repeat; shuffle: boolean; error: string
  downloadedTracks: Track[]; downloading: string[]
  playlists: Playlist[]
  settings: Settings; profiles: Profile[]; activeProfile: string
  load(): Promise<void>; addFiles(f: File[]): Promise<void>; removeTrack(id: string): Promise<void>
  downloadTrack(t: Track): Promise<void>; removeDownload(id: string): Promise<void>
  play(i: number, q?: Track[]): Promise<void>; playPlaylist(playlistTracks: Track[]): Promise<void>
  autoplaySimilar(): Promise<void>
  toggle(): void; next(): void; prev(): void
  cycleRepeat(): void; toggleShuffle(): void
  createPlaylist(name: string): void; importPlaylist(name: string, tracks: Track[]): void; deletePlaylist(id: string): void
  addToPlaylist(pid: string, t: Track): void; removeFromPlaylist(pid: string, tid: string): void
  set(p: Partial<Settings>): void; saveProfile(n: string): void; useProfile(id: string): void
}
export const useStore = create<S>()(persist((set, get) => ({
  tracks: [], queue: [], idx: -1, playing: false, repeat: 'off', shuffle: false, error: '',
  downloadedTracks: [], downloading: [],
  playlists: [], settings: base, profiles: presets, activeProfile: 'focus',
  async load() {
    try { set({ tracks: arr<Track>(await LocalFileSource.list()) }) } catch { set({ tracks: [] }) }
    try {
      const db = await dlDb
      set({ downloadedTracks: arr<Track>(await db.getAll('meta')).filter(t => t && typeof t.id === 'string') })
    } catch { /* downloads unavailable in this browser */ }
  },
  async addFiles(f) {
    try {
      const t = await LocalFileSource.add(f)
      set(s => ({ tracks: [...(s.tracks ?? []), ...t] }))
    } catch { set({ error: GENERIC_ERROR }) }
  },
  async removeTrack(id) {
    try { await LocalFileSource.remove(id) } catch { /* ignore */ }
    set(s => ({
      tracks: (s.tracks ?? []).filter(t => t.id !== id),
      playlists: (s.playlists ?? []).map(p => ({ ...p, tracks: (p.tracks ?? []).filter(t => t.id !== id) })),
    }))
  },
  async downloadTrack(t) {
    if (!t || !t.previewUrl || t.source === 'local') return
    const s0 = get()
    if (s0.downloadedTracks.some(x => x.id === t.id) || s0.downloading.includes(t.id)) return
    set({ downloading: [...s0.downloading, t.id], error: '' })
    try {
      let data: { buf: ArrayBuffer; mime: string }
      try {
        data = await fetchAudio(t.previewUrl)
      } catch (e) {
        if (t.source !== 'deezer') throw e
        const fresh = await DeezerSource.freshPreview(t.id)
        if (!fresh) throw e
        data = await fetchAudio(fresh)
      }
      const db = await dlDb
      const tx = db.transaction(['audio', 'meta'], 'readwrite')
      await Promise.all([
        tx.objectStore('audio').put({ buf: data.buf, mime: data.mime }, t.id),
        tx.objectStore('meta').put(t, t.id),
        tx.done,
      ])
      set(s => ({ downloadedTracks: [...s.downloadedTracks.filter(x => x.id !== t.id), t] }))
    } catch {
      set({ error: GENERIC_ERROR })
    } finally {
      set(s => ({ downloading: s.downloading.filter(x => x !== t.id) }))
    }
  },
  async removeDownload(id) {
    try {
      const db = await dlDb
      const tx = db.transaction(['audio', 'meta'], 'readwrite')
      await Promise.all([tx.objectStore('audio').delete(id), tx.objectStore('meta').delete(id), tx.done])
    } catch { /* ignore */ }
    set(s => ({ downloadedTracks: s.downloadedTracks.filter(x => x.id !== id) }))
  },
  async play(i, q) {
    const queue = arr<Track>(q ?? get().queue)
    const t = queue[i]
    if (!t || typeof t !== 'object') return
    set({ queue, idx: i, playing: true, error: '' })
    const stale = () => get().queue[get().idx]?.id !== t.id
    try {
      engine.el.playbackRate = get().settings.speed
      engine.el.volume = get().settings.volume
      let played = false
      if (get().downloadedTracks.some(x => x.id === t.id)) {
        try {
          const rec = await (await dlDb).get('audio', t.id)
          if (rec?.buf) {
            await engine.play(new Blob([rec.buf], { type: rec.mime || 'audio/mpeg' }))
            played = true
          }
        } catch { /* fall back to the online source */ }
      }
      if (played) return
      if (t.previewUrl) {
        try {
          await engine.playUrl(t.previewUrl)
        } catch (e) {
          if (stale()) return
          if (t.source !== 'deezer') throw e
          const fresh = await DeezerSource.freshPreview(t.id)
          if (!fresh) throw e
          await engine.playUrl(fresh)
        }
      } else if (t.source === 'local' || !t.source) {
        const b = await LocalFileSource.blob(t.id)
        if (!b) throw new Error('missing')
        await engine.play(b)
      } else {
        throw new Error('no source')
      }
    } catch {
      if (stale()) return
      set({ playing: false, error: GENERIC_ERROR })
    }
  },
  async playPlaylist(playlistTracks) {
    const list = arr<Track>(playlistTracks)
    if (!list.length) return
    await get().play(0, list)
  },
  async autoplaySimilar() {
    const { queue, idx, settings } = get()
    const last = queue[idx]
    if (!last || last.source === 'local' || !last.artist || last.artist === 'Unknown artist') { set({ playing: false }); return }
    try {
      let found: Track[] = []
      for (const q of [last.artist, last.title]) {
        const r = await DeezerSource.search(q)
        found = r.filter(t => !queue.some(x => x.id === t.id) && !(settings.showExplicit === false && t.explicit === true))
        if (found.length) break
      }
      if (!found.length) { set({ playing: false }); return }
      const nq = [...queue, ...found.slice(0, 10)]
      await get().play(queue.length, nq)
    } catch {
      set({ playing: false })
    }
  },
  toggle() {
    const { playing, queue } = get()
    if (!queue?.length) return
    try { playing ? engine.el.pause() : engine.el.play().catch(() => set({ playing: false })) } catch { /* ignore */ }
    set({ playing: !playing })
  },
  next() {
    const { queue, idx, repeat, shuffle, settings } = get()
    if (!queue?.length) return
    const n = shuffle ? Math.floor(Math.random() * queue.length) : idx + 1
    if (n >= queue.length) {
      if (repeat === 'all') get().play(0)
      else if (settings.autoplay) get().autoplaySimilar()
      else set({ playing: false })
    } else get().play(n)
  },
  prev() {
    if (!get().queue?.length) return
    if (engine.el.currentTime > 3) engine.el.currentTime = 0
    else get().play(Math.max(0, get().idx - 1))
  },
  cycleRepeat() { set(s => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })) },
  toggleShuffle() { set(s => ({ shuffle: !s.shuffle })) },
  createPlaylist(name) { set(s => ({ playlists: [...(s.playlists ?? []), { id: crypto.randomUUID(), name, tracks: [] }] })) },
  importPlaylist(name, tracks) {
    const list = arr<Track>(tracks).filter((t, i, a) => a.findIndex(x => x.id === t.id) === i)
    set(s => ({ playlists: [...(s.playlists ?? []), { id: crypto.randomUUID(), name, tracks: list }] }))
  },
  deletePlaylist(id) { set(s => ({ playlists: (s.playlists ?? []).filter(p => p.id !== id) })) },
  addToPlaylist(pid, t) {
    set(s => ({ playlists: (s.playlists ?? []).map(p => p.id === pid && !(p.tracks ?? []).some(x => x.id === t.id) ? { ...p, tracks: [...(p.tracks ?? []), t] } : p) }))
  },
  removeFromPlaylist(pid, tid) {
    set(s => ({ playlists: (s.playlists ?? []).map(p => p.id === pid ? { ...p, tracks: (p.tracks ?? []).filter(x => x.id !== tid) } : p) }))
  },
  set(p) {
    const settings = fixSettings({ ...get().settings, ...p })
    set({ settings })
    try {
      if (p.speed) engine.el.playbackRate = settings.speed
      if (p.volume !== undefined) engine.el.volume = settings.volume
    } catch { /* ignore */ }
  },
  saveProfile(name) {
    const p: Profile = { id: crypto.randomUUID(), name, settings: get().settings }
    set(s => ({ profiles: [...(s.profiles ?? []), p], activeProfile: p.id }))
  },
  useProfile(id) { const p = (get().profiles ?? []).find(p => p.id === id); if (p) { set({ activeProfile: id }); get().set(p.settings) } },
}), {
  name: 'tunes', storage: createJSONStorage(() => idbStorage),
  partialize: s => ({ settings: s.settings, profiles: s.profiles, activeProfile: s.activeProfile, repeat: s.repeat, shuffle: s.shuffle, playlists: s.playlists }),
  merge: (persisted, current) => {
    const p = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<S>
    const profiles = arr<Profile>(p.profiles).filter(x => x && typeof x.id === 'string').map(x => ({ ...x, name: x.name ?? 'Profile', settings: fixSettings(x.settings) }))
    return {
      ...current,
      settings: fixSettings(p.settings),
      profiles: profiles.length ? profiles : presets,
      activeProfile: typeof p.activeProfile === 'string' ? p.activeProfile : current.activeProfile,
      repeat: p.repeat === 'all' || p.repeat === 'one' ? p.repeat : 'off',
      shuffle: !!p.shuffle,
      playlists: fixPlaylists(p.playlists),
    }
  },
}))

engine.el.addEventListener('ended', () => {
  const s = useStore.getState()
  if (s.repeat === 'one') s.play(s.idx); else s.next()
})
engine.el.addEventListener('error', () => {
  if (engine.el.src) useStore.setState({ playing: false, error: GENERIC_ERROR })
})
