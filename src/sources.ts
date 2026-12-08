import { openDB } from 'idb'
import type { Track, TrackSource } from './types'

export const dbp = openDB('tunes', 1, {
  upgrade(d) {
    d.createObjectStore('kv')
    d.createObjectStore('files')
  },
})

const duration = (url: string) =>
  new Promise<number>(res => {
    const a = new Audio(url)
    a.onloadedmetadata = () => res(a.duration || 0)
    a.onerror = () => res(0)
  })

export const LocalFileSource: TrackSource & { remove(id: string): Promise<void> } = {
  async add(files) {
    const out: Track[] = []
    for (const f of files.filter(f => f.type.startsWith('audio/'))) {
      const name = f.name.replace(/\.[^.]+$/, '')
      const [artist, title] = name.includes(' - ') ? name.split(' - ', 2) : ['Unknown artist', name]
      const t: Track = {
        id: crypto.randomUUID(),
        title,
        artist,
        album: 'Local files',
        duration: await duration(URL.createObjectURL(f)),
        source: 'local',
      }
      await (await dbp).put('files', { track: t, blob: f }, t.id)
      out.push(t)
    }
    return out
  },
  async list() {
    return (await (await dbp).getAll('files')).map(r => r.track as Track)
  },
  async blob(id) {
    return (await (await dbp).get('files', id))?.blob
  },
  async remove(id) {
    await (await dbp).delete('files', id)
  },
}
