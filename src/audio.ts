export const BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]

class Engine {
  el: HTMLAudioElement = new Audio()

  constructor() {
    this.el.preload = 'auto'
    this.el.setAttribute('playsinline', '')
  }

  private release() {
    if (this.el.src && this.el.src.startsWith('blob:')) URL.revokeObjectURL(this.el.src)
  }

  async play(blob: Blob): Promise<void> {
    this.release()
    this.el.removeAttribute('crossorigin')
    this.el.src = URL.createObjectURL(blob)
    await this.el.play()
  }

  async playUrl(url: string): Promise<void> {
    this.release()
    this.el.removeAttribute('crossorigin')
    this.el.src = url
    await this.el.play()
  }

  // Equalizer is disabled so streams can play without CORS restrictions.
  setEq(_gains: number[]): void {}
}

export const engine = new Engine()
