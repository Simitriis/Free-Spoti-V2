import type { Track } from './types'

export interface AudiusArtist { id: string; name: string; followers: number; img?: string }
export interface AudiusPlaylist {
  id: string; title: string; artist: string; art?: string
  trackCount: number; isAlbum: boolean; created?: string
}

const APP = 'tunes-app'
const FALLBACK = 'https://discoveryprovider.audius.co'
let host: string | undefined

async function getHost(): Promise<string> {
  if (host) return host
  try {
    const r = await fetch('https://api.audius.co')
    const hosts: string[] = (await r.json()).data
    host = hosts[Math.floor(Math.random() * hosts.length)]
  } catch {
    host = FALLBACK
  }
  return host!
}

async function get(path: string) {
  const h = await getHost()
  const sep = path.includes('?') ? '&' : '?'
  const r = await fetch(`${h}/v1${path}${sep}app_name=${APP}`)
  if (!r.ok) { host = undefined; throw new Error('Audius error ' + r.status) }
  return (await r.json()).data
}

async function sorted(path: string, recent: boolean) {
  if (!recent) return get(path)
  try { return await get(path + '&sort_method=recent') } catch { return get(path) }
}

const when = (s?: string) => Date.parse(s ?? '') || 0

const toTrack = (t: any): Track => ({
  id: 'audius:' + t.id,
  title: t.title,
  artist: t.user?.name ?? 'Unknown artist',
  album: 'Audius',
  duration: t.duration ?? 0,
  genre: t.genre,
  explicit: t.parental_warning_type === 'explicit',
  created: t.release_date ?? t.created_at,
  source: 'audius',
  art: t.artwork?.['150x150'],
})

const toList = (p: any): AudiusPlaylist => ({
  id: p.id,
  title: p.playlist_name ?? 'Untitled',
  artist: p.user?.name ?? 'Unknown artist',
  art: p.artwork?.['150x150'],
  trackCount: p.track_count ?? p.playlist_contents?.track_ids?.length ?? 0,
  isAlbum: !!p.is_album,
  created: p.created_at ?? p.release_date,
})

export const AudiusSource = {
  async search(q: string, recent = false): Promise<Track[]> {
    const d: any[] = await sorted(`/tracks/search?query=${encodeURIComponent(q)}&limit=25`, recent)
    const out = (Array.isArray(d) ? d : []).filter(t => t && t.is_streamable !== false).map(toTrack)
    if (recent) out.sort((a, b) => when(b.created) - when(a.created))
    return out
  },
  async searchArtists(q: string): Promise<AudiusArtist[]> {
    const d: any[] = await get(`/users/search?query=${encodeURIComponent(q)}&limit=10`)
    return d.map(u => ({ id: u.id, name: u.name, followers: u.follower_count ?? 0, img: u.profile_picture?.['150x150'] }))
  },
  async searchPlaylists(q: string, recent = false): Promise<AudiusPlaylist[]> {
    const enc = encodeURIComponent(q)
    const [a, b] = await Promise.all([
      sorted(`/playlists/search?query=${enc}&limit=25`, recent).catch(() => []),
      get(`/full/search/full?query=${enc}&kind=albums&limit=25`).catch(() => null),
    ])
    const albums: any[] = Array.isArray(b?.albums) ? b.albums.map((x: any) => ({ ...x, is_album: true })) : []
    const seen = new Set<string>()
    const out: AudiusPlaylist[] = []
    for (const p of [...(Array.isArray(a) ? a : []), ...albums]) {
      if (!p || !p.id || seen.has(p.id)) continue
      seen.add(p.id)
      out.push(toList(p))
    }
    if (recent) out.sort((x, y) => when(y.created) - when(x.created))
    return out
  },
  async playlistTracks(id: string): Promise<Track[]> {
    const enc = encodeURIComponent(id)
    let d: any[] = []
    try { const r = await get(`/playlists/${enc}/tracks`); d = Array.isArray(r) ? r : [] } catch { /* try next */ }
    if (!d.length) {
      try {
        const r = await get(`/full/playlists/${enc}`)
        const p = Array.isArray(r) ? r[0] : r
        d = Array.isArray(p?.tracks) ? p.tracks : []
      } catch { /* empty */ }
    }
    return d.filter(t => t && t.is_streamable !== false).map(toTrack)
  },
  async artistTracks(id: string): Promise<Track[]> {
    const d: any[] = await get(`/users/${id}/tracks?limit=25`)
    return d.filter(t => t.is_streamable !== false).map(toTrack)
  },
  async streamUrl(trackId: string): Promise<string> {
    const id = encodeURIComponent(trackId.replace('audius:', ''))
    return `https://api.audius.co/v1/tracks/${id}/stream?app_name=${APP}`
  },
  resetHost() { host = undefined },
}
