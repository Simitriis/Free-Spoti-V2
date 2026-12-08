import type { Track } from './types'

export interface AudiusArtist { id: string; name: string; followers: number; img?: string }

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

const toTrack = (t: any): Track => ({
  id: 'audius:' + t.id,
  title: t.title,
  artist: t.user?.name ?? 'Unknown artist',
  album: 'Audius',
  duration: t.duration ?? 0,
  genre: t.genre,
  source: 'audius',
  art: t.artwork?.['150x150'],
})

export const AudiusSource = {
  async search(q: string): Promise<Track[]> {
    const d: any[] = await get(`/tracks/search?query=${encodeURIComponent(q)}&limit=25`)
    return d.filter(t => t.is_streamable !== false).map(toTrack)
  },
  async searchArtists(q: string): Promise<AudiusArtist[]> {
    const d: any[] = await get(`/users/search?query=${encodeURIComponent(q)}&limit=10`)
    return d.map(u => ({ id: u.id, name: u.name, followers: u.follower_count ?? 0, img: u.profile_picture?.['150x150'] }))
  },
  async artistTracks(id: string): Promise<Track[]> {
    const d: any[] = await get(`/users/${id}/tracks?limit=25`)
    return d.filter(t => t.is_streamable !== false).map(toTrack)
  },
  async streamUrl(trackId: string): Promise<string> {
    const h = await getHost()
    const id = encodeURIComponent(trackId.replace('audius:', ''))
    return `${h}/v1/tracks/${id}/stream?app_name=${APP}`
  },
  resetHost() { host = undefined },
}
