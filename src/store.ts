import { create } from 'zustand'
import { persist, createJSONStorage, StateStorage } from 'zustand/middleware'
import { engine } from './audio'
import { dbp, LocalFileSource } from './sources'
import type { Profile, Repeat, Settings, Track } from './types'

const idbStorage: StateStorage = {
  getItem: async k => (await (await dbp).get('kv', k)) ?? null,
  setItem: async (k, v) => { await (await dbp).put('kv', v, k) },
  removeItem: async k => { await (await dbp).delete('kv', k) },
}
const base: Settings = { theme: 'dark', accent: '#1db954', density: 'comfortable', radius: 10, fontSize: 16, cover: 'rounded', speed: 1, volume: 0.8, eq: Array(10).fill(0) }
const presets: Profile[] = [
  { id: 'focus', name: 'Focus', settings: { ...base, eq: [0, 0, 0, 1, 2, 2, 1, 0, 0, 0] } },
  { id: 'workout', name: 'Workout', settings: { ...base, accent: '#ff5722', eq: [5, 4, 2, 0, 0, 1, 2, 3, 3, 2] } },
  { id: 'night', name: 'Late Night', settings: { ...base, theme: 'oled', volume: 0.4, eq: [2, 2, 1, 0, 0, 0, -1, -2, -2, -3] } },
]
interface S {
  tracks: Track[]; queue: string[]; idx: number; playing: boolean; repeat: Repeat; shuffle: boolean
  settings: Settings; profiles: Profile[]; activeProfile: string
  load(): Promise<void>; addFiles(f: File[]): Promise<void>
  play(i: number, q?: string[]): Promise<void>; toggle(): void; next(): void; prev(): void
  cycleRepeat(): void; toggleShuffle(): void
  set(p: Partial<Settings>): void; saveProfile(n: string): void; useProfile(id: string): void
}
export const useStore = create<S>()(persist((set, get) => ({
  tracks: [], queue: [], idx: -1, playing: false, repeat: 'off', shuffle: false,
  settings: base, profiles: presets, activeProfile: 'focus',
  async load() { set({ tracks: await LocalFileSource.list() }) },
  async addFiles(f) { const t = await LocalFileSource.add(f); set(s => ({ tracks: [...s.tracks, ...t] })) },
  async play(i, q) {
    const queue = q ?? get().queue; const id = queue[i]; if (!id) return
    const b = await LocalFileSource.blob(id); if (!b) return
    set({ queue, idx: i, playing: true })
    engine.el.playbackRate = get().settings.speed; engine.setEq(get().settings.eq)
    await engine.play(b)
  },
  toggle() { const { playing } = get(); playing ? engine.el.pause() : engine.el.play(); set({ playing: !playing }) },
  next() {
    const { queue, idx, repeat, shuffle } = get(); if (!queue.length) return
    const n = shuffle ? Math.floor(Math.random() * queue.length) : idx + 1
    if (n >= queue.length) { if (repeat === 'all') get().play(0); else set({ playing: false }) } else get().play(n)
  },
  prev() { if (engine.el.currentTime > 3) engine.el.currentTime = 0; else get().play(Math.max(0, get().idx - 1)) },
  cycleRepeat() { set(s => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })) },
  toggleShuffle() { set(s => ({ shuffle: !s.shuffle })) },
  set(p) {
    const settings = { ...get().settings, ...p }; set({ settings })
    if (p.eq) engine.setEq(p.eq); if (p.speed) engine.el.playbackRate = p.speed
    if (p.volume !== undefined) engine.el.volume = p.volume
  },
  saveProfile(name) {
    const p: Profile = { id: crypto.randomUUID(), name, settings: get().settings }
    set(s => ({ profiles: [...s.profiles, p], activeProfile: p.id }))
  },
  useProfile(id) { const p = get().profiles.find(p => p.id === id); if (p) { set({ activeProfile: id }); get().set(p.settings) } },
}), { name: 'tunes', storage: createJSONStorage(() => idbStorage), partialize: s => ({ settings: s.settings, profiles: s.profiles, activeProfile: s.activeProfile, repeat: s.repeat, shuffle: s.shuffle }) }))

engine.el.addEventListener('ended', () => {
  const s = useStore.getState(); if (s.repeat === 'one') s.play(s.idx); else s.next()
})
