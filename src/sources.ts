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
  ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', weba: 'audio/webm',
}
const ext = (n: string) => n.split('.').pop()?.toLowerCase() ?? ''
const isAudio = (f: File) => f.type.startsWith('audio/') || ext(f.name) in MIME || f.type === ''
const mimeOf = (f: File) => MIME[ext(f.name)] ?? (f.type.startsWith('audio/') ? f.type : 'audio/mpeg')

async function viaElement(blob: Blob): Promise<number> {
  const url = URL.createObjectURL(blob)
  try {
    return await new Promise<number>(res => {
      const a = new Audio()
      a.preload = 'metadata'
      let done = false
      const fin = (v: number) => {
        if (done) return
        done = true
        clearTimeout(tm)
        a.removeAttribute('src')
        a.load()
        res(v)
      }
      const tm = setTimeout(() => fin(0), 7000)
      a.onerror = () => fin(0)
      a.onloadedmetadata = () => {
        if (isFinite(a.duration) && a.duration > 0) return fin(a.duration)
        a.ontimeupdate = () => { if (isFinite(a.duration) && a.duration > 0) fin(a.duration) }
        a.currentTime = 1e101
      }
      a.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function viaDecode(buf: ArrayBuffer): Promise<number> {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    const b = await ctx.decodeAudioData(buf.slice(0))
    ctx.close()
    return b.duration || 0
  } catch {
    return 0
  }
}

function viaMp3(b: Uint8Array): number {
  let i = 0
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9])
  const V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
  const V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
  for (let n = i; n < Math.min(b.length - 4, i + 65536); n++) {
    if (b[n] !== 0xff || (b[n + 1] & 0xe0) !== 0xe0) continue
    const ver = (b[n + 1] >> 3) & 3, layer = (b[n + 1] >> 1) & 3, idx = b[n + 2] >> 4
    if (layer !== 1 || ver === 1 || idx === 0 || idx === 15) continue
    const kbps = (ver === 3 ? V1 : V2)[idx]
    return ((b.length - n) * 8) / (kbps * 1000)
  }
  return 0
}

function readTags(b: Uint8Array): { title?: string; artist?: string; album?: string } {
  try {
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

async function toBlob(r: any): Promise<Blob | undefined> {
  if (r.buf) return new Blob([r.buf], { type: r.mime || 'audio/mpeg' })
  if (r.blob) {
    try {
      const ab = await r.blob.arrayBuffer()
      return new Blob([ab], { type: r.blob.type?.startsWith('audio/') ? r.blob.type : 'audio/mpeg' })
    } catch {
      return undefined
    }
  }
  return undefined
}

export const LocalFileSource: TrackSource & {
  remove(id: string): Promise<void>
  updateDuration(id: string, d: number): Promise<void>
} = {
  async add(files) {
    const db = await dbp
    const out: Track[] = []
    for (const f of files.filter(isAudio)) {
      const buf = await f.arrayBuffer()
      const bytes = new Uint8Array(buf)
      const mime = mimeOf(f)
      const blob = new Blob([buf], { type: mime })
      const name = f.name.replace(/\.[^.]+$/, '')
      const [fa, ft] = name.includes(' - ') ? name.split(' - ', 2) : ['Unknown artist', name]
      const tags = readTags(bytes)
      const duration = (await viaElement(blob)) || (await viaDecode(buf)) || viaMp3(bytes)
      const t: Track = {
        id: crypto.randomUUID(),
        title: tags.title || ft,
        artist: tags.artist || fa,
        album: tags.album || 'Local files',
        duration,
        source: 'local',
      }
      await db.put('files', { track: t, buf, mime }, t.id)
      out.push(t)
    }
    return out
  },
  async list() {
    const db = await dbp
    const out: Track[] = []
    for (const r of await db.getAll('files')) {
      if (!r.buf && r.blob) {
        try {
          r.buf = await r.blob.arrayBuffer()
          r.mime = r.blob.type?.startsWith('audio/') ? r.blob.type : 'audio/mpeg'
          delete r.blob
          await db.put('files', r, r.track.id)
        } catch { /* keep old record */ }
      }
      out.push(r.track as Track)
    }
    return out
  },
  async blob(id) {
    const r = await (await dbp).get('files', id)
    return r ? toBlob(r) : undefined
  },
  async updateDuration(id, d) {
    const db = await dbp
    const r = await db.get('files', id)
    if (r) await db.put('files', { ...r, track: { ...r.track, duration: d } }, id)
  },
  async remove(id) {
    await (await dbp).delete('files', id)
  },
}
