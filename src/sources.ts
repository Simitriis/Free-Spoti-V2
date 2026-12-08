import { openDB } from 'idb'
import type { Track, TrackSource } from './types'

export const dbp = openDB('tunes', 1, {
  upgrade(d) {
    d.createObjectStore('kv')
    d.createObjectStore('files')
  },
})

const MIME: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
  ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac',
}
const ext = (n: string) => n.split('.').pop()?.toLowerCase() ?? ''
const isAudio = (f: File) => f.type.startsWith('audio/') || ext(f.name) in MIME

async function readDuration(blob: Blob): Promise<number> {
  const url = URL.createObjectURL(blob)
  try {
    const d = await new Promise<number>(res => {
      const a = new Audio()
      a.preload = 'metadata'
      const done = (v: number) => { clearTimeout(timer); res(v) }
      const timer = setTimeout(() => done(0), 6000)
      a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0)
      a.onerror = () => done(0)
      a.src = url
    })
    if (d > 0) return d
  } finally {
    URL.revokeObjectURL(url)
  }
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    ctx.close()
    return buf.duration || 0
  } catch {
    return 0
  }
}

async function readTags(blob: Blob): Promise<{ title?: string; artist?: string; album?: string }> {
  try {
    const b = new Uint8Array(await blob.slice(0, 262144).arrayBuffer())
    if (String.fromCharCode(b[0], b[1], b[2]) !== 'ID3') return {}
    const v = b[3]
    const size = (b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]
    const end = Math.min(size + 10, b.length)
    const out: Record<string, string> = {}
    let p = 10
    while (p + 10 < end) {
      const id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3])
      if (!/^[A-Z0-9]{4}$/.test(id)) break
      const len = v === 4
        ? (b[p + 4] << 21) | (b[p + 5] << 14) | (b[p + 6] << 7) | b[p + 7]
        : b[p + 4] * 16777216 + (b[p + 5] << 16) + (b[p + 6] << 8) + b[p + 7]
      if (id === 'TIT2' || id === 'TPE1' || id === 'TALB') {
        const enc = b[p + 10]
        const label = enc === 1 ? 'utf-16le' : enc === 2 ? 'utf-16be' : enc === 3 ? 'utf-8' : 'iso-8859-1'
        out[id] = new TextDecoder(label).decode(b.slice(p + 11, p + 10 + len)).replace(/\0/g, '').trim()
      }
      p += 10 + len
    }
    return { title: out.TIT2, artist: out.TPE1, album: out.TALB }
  } catch {
    return {}
  }
}

export const LocalFileSource: TrackSource & { remove(id: string): Promise<void> } = {
  async add(files) {
    const out: Track[] = []
    for (const f of files.filter(isAudio)) {
      const mime = f.type.startsWith('audio/') ? f.type : MIME[ext(f.name)] ?? 'audio/mpeg'
      const blob = new Blob([f], { type: mime })
      const name = f.name.replace(/\.[^.]+$/, '')
      const [fa, ft] = name.includes(' - ') ? name.split(' - ', 2) : ['Unknown artist', name]
      const tags = await readTags(blob)
      const t: Track = {
        id: crypto.randomUUID(),
        title: tags.title || ft,
        artist: tags.artist || fa,
        album: tags.album || 'Local files',
        duration: await readDuration(blob),
        source: 'local',
      }
      await (await dbp).put('files', { track: t, blob }, t.id)
      out.push(t)
    }
    return out
  },
  async list() {
    const db = await dbp
    const out: Track[] = []
    for (const r of await db.getAll('files')) {
      let t = r.track as Track
      if (!(t.duration > 0) && r.blob) {
        const d = await readDuration(r.blob)
        if (d > 0) { t = { ...t, duration: d }; await db.put('files', { ...r, track: t }, t.id) }
      }
      out.push(t)
    }
    return out
  },
  async blob(id) {
    const r = await (await dbp).get('files', id)
    if (!r?.blob) return undefined
    const b: Blob = r.blob
    return b.type.startsWith('audio/') ? b : new Blob([b], { type: 'audio/mpeg' })
  },
  async remove(id) {
    await (await dbp).delete('files', id)
  },
}
