import type { Track } from './types'

export interface SearchArtist { id: string; name: string; followers: number; img?: string }
export interface SearchList {
  id: string; title: string; artist: string; art?: string; trackCount: number
  kind: 'playlist' | 'album' | 'ep' | 'single'; recency?: number
}

const TIMEOUT_MS = 8000
const DZ = 'https://api.deezer.com'
const JAMENDO_ID = 'eaa492e6'
const CACHE_MAX = 200
const cache = new Map<string, Promise<any>>()
const arr = (v: any): any[] => (Array.isArray(v) ? v : [])

class ApiError extends Error {}

async function viaProxy(make: (u: string) => string, url: string): Promise<any> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(make(url), { signal: ctrl.signal })
    if (!r.ok) throw new Error('Proxy error (' + r.status + ')')
    const text = await r.text()
    try { return JSON.parse(text) } catch { throw new Error('Proxy returned an invalid response') }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new Error('Request timed out')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

let jsonpId = 0
function viaJsonp(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const w = window as any
    const cb = '__tunes_cb_' + ++jsonpId
    const s = document.createElement('script')
    let timer: ReturnType<typeof setTimeout> | undefined
    let finished = false
    const cleanup = () => {
      if (timer) clearTimeout(timer)
      s.onload = null
      s.onerror = null
      try { s.remove() } catch { /* already gone */ }
      w[cb] = () => { /* ignore late responses */ }
      setTimeout(() => { try { delete w[cb] } catch { /* ignore */ } }, 60000)
    }
    const finish = (fn: () => void) => {
      if (finished) return
      finished = true
      cleanup()
      fn()
    }
    timer = setTimeout(() => finish(() => reject(new Error('Request timed out'))), TIMEOUT_MS)
    w[cb] = (data: any) => finish(() => resolve(data))
    s.onerror = () => finish(() => reject(new Error('Network error')))
    s.onload = () => finish(() => reject(new Error('Invalid response')))
    try {
      s.src = url.includes('jamendo.com')
        ? url.replace('format=json', 'format=jsonp') + '&callback=' + cb
        : url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb
      document.head.appendChild(s)
    } catch (e) {
      finish(() => reject(e instanceof Error ? e : new Error('Could not load script')))
    }
  })
}

const METHODS: { name: string; run: (u: string) => Promise<any> }[] = [
  { name: 'allorigins', run: u => viaProxy(t => `https://api.allorigins.win/raw?url=${encodeURIComponent(t)}`, u) },
  { name: 'corsproxy', run: u => viaProxy(t => `https://corsproxy.io/?url=${encodeURIComponent(t)}`, u) },
  { name: 'direct', run: viaJsonp },
]
let preferred = 0

function apiProblem(j: any): { msg: string; retry: boolean } | null {
  const e = j?.error
  if (!e) return null
  const msg = typeof e === 'string' ? e : e.message ?? 'API error'
  const code = typeof e === 'object' ? Number(e.code) : NaN
  return { msg, retry: code === 4 || code === 700 || /quota|limit|unavailable|too many/i.test(msg) }
}

async function request(url: string): Promise<any> {
  const order = METHODS.map((_, i) => i).sort((a, b) => (a === preferred ? -1 : b === preferred ? 1 : a - b))
  const failures: string[] = []
  for (const i of order) {
    const m = METHODS[i]
    try {
      const j = await m.run(url)
      const bad = apiProblem(j)
      if (bad) {
        if (!bad.retry) throw new ApiError(bad.msg)
        failures.push(`${m.name}: ${bad.msg}`)
        continue
      }
      preferred = i
      return j ?? {}
    } catch (e) {
      if (e instanceof ApiError) throw e
      failures.push(`${m.name}: ${(e as Error)?.message || 'failed'}`)
    }
  }
  throw new Error(`Could not reach the music service (${failures.join('; ')})`)
}

function getJson(url: string, fresh = false): Promise<any> {
  if (!fresh && cache.has(url)) return cache.get(url)!
  const p = request(url)
  if (!fresh) {
    cache.set(url, p)
    if (cache.size > CACHE_MAX) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
    p.catch(() => { if (cache.get(url) === p) cache.delete(url) })
  }
  return p
}

const dzTrack = (t: any, artFallback?: string): Track | null =>
  t && t.id && t.preview
    ? {
        id: 'deezer:' + t.id,
        title: t.title ?? 'Untitled',
        artist: t.artist?.name ?? 'Unknown artist',
        album: t.album?.title ?? '',
        duration: 30,
        explicit: !!t.explicit_lyrics,
        recency: t.album?.id,
        source: 'deezer',
        previewUrl: t.preview,
        art: t.album?.cover_medium ?? artFallback ?? t.artist?.picture_medium,
      }
    : null

const dzTracks = (d: any, artFallback?: string): Track[] =>
  arr(d).map(t => dzTrack(t, artFallback)).filter((t): t is Track => !!t)

const dzPlaylist = (p: any): SearchList => ({
  id: String(p.id),
  title: p.title ?? 'Untitled',
  artist: p.user?.name ?? '',
  art: p.picture_medium,
  trackCount: p.nb_tracks ?? 0,
  kind: 'playlist',
})

const dzAlbum = (a: any): SearchList => ({
  id: String(a.id),
  title: a.title ?? 'Untitled',
  artist: a.artist?.name ?? 'Unknown artist',
  art: a.cover_medium,
  trackCount: a.nb_tracks ?? 0,
  kind: a.record_type === 'ep' ? 'ep' : a.record_type === 'single' ? 'single' : 'album',
  recency: Number(a.id) || undefined,
})

export const DeezerSource = {
  async search(q: string): Promise<Track[]> {
    const j = await getJson(`${DZ}/search?q=${encodeURIComponent(q)}&limit=25`)
    return dzTracks(j?.data)
  },
  async searchArtists(q: string): Promise<SearchArtist[]> {
    const j = await getJson(`${DZ}/search/artist?q=${encodeURIComponent(q)}&limit=10`)
    return arr(j?.data).filter(a => a && a.id).map(a => ({ id: String(a.id), name: a.name ?? 'Unknown', followers: a.nb_fan ?? 0, img: a.picture_medium }))
  },
  async searchPlaylists(q: string): Promise<SearchList[]> {
    const j = await getJson(`${DZ}/search/playlist?q=${encodeURIComponent(q)}&limit=25`)
    return arr(j?.data).filter(p => p && p.id).map(dzPlaylist)
  },
  async searchAlbums(q: string): Promise<SearchList[]> {
    const j = await getJson(`${DZ}/search/album?q=${encodeURIComponent(q)}&limit=25`)
    return arr(j?.data).filter(a => a && a.id).map(dzAlbum)
  },
  async listTracks(l: SearchList): Promise<Track[]> {
    const path = l.kind === 'playlist' ? `/playlist/${l.id}/tracks?limit=100` : `/album/${l.id}/tracks?limit=100`
    const j = await getJson(DZ + path)
    return dzTracks(j?.data, l.art)
  },
  async artistTracks(id: string): Promise<Track[]> {
    const j = await getJson(`${DZ}/artist/${id}/top?limit=25`)
    return dzTracks(j?.data)
  },
  async freshPreview(trackId: string): Promise<string | undefined> {
    const j = await getJson(`${DZ}/track/${trackId.replace('deezer:', '')}`, true)
    return typeof j?.preview === 'string' && j.preview ? j.preview : undefined
  },
}

export const JamendoSource = {
  async search(q: string): Promise<Track[]> {
    const j = await getJson(`https://api.jamendo.com/v3.0/tracks/?client_id=${JAMENDO_ID}&format=json&limit=20&search=${encodeURIComponent(q)}`)
    if (j?.headers?.status === 'failed') throw new Error(j.headers.error_message || 'Jamendo error')
    return arr(j?.results)
      .filter(t => t && t.id && t.audio)
      .map((t): Track => ({
        id: 'jamendo:' + t.id,
        title: t.name ?? 'Untitled',
        artist: t.artist_name ?? 'Unknown artist',
        album: t.album_name ?? '',
        duration: Number(t.duration) || 0,
        created: t.releasedate,
        source: 'jamendo',
        previewUrl: t.audio,
        art: t.image,
      }))
  },
}
