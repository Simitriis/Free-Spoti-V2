export interface Track {
  id: string; title: string; artist: string; album: string; duration: number
  explicit?: boolean; genre?: string; created?: string; recency?: number
  source?: 'deezer' | 'jamendo' | 'audius' | 'local'
  previewUrl?: string
  art?: string
}
export interface Playlist { id: string; name: string; tracks: Track[] }
export type Theme = 'dark' | 'light' | 'oled'
export type SearchSource = 'deezer' | 'jamendo'
export interface Settings {
  theme: Theme; accent: string; density: 'compact' | 'comfortable' | 'spacious'
  radius: number; fontSize: number; cover: 'square' | 'rounded' | 'circle'
  speed: number; volume: number; eq: number[]
  showExplicit: boolean; crossfade: number; autoplay: boolean; sidebarWidth: number
  searchPreference: SearchSource
}
export interface Profile { id: string; name: string; settings: Settings }
export type Repeat = 'off' | 'all' | 'one'
export interface TrackSource {
  add(files: File[]): Promise<Track[]>
  list(): Promise<Track[]>
  blob(id: string): Promise<Blob | undefined>
}
