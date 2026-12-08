export const BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
class Engine {
  el = new Audio(); ctx?: AudioContext; filters: BiquadFilterNode[] = []
  private init() {
    if (this.ctx) return
    this.ctx = new AudioContext()
    const src = this.ctx.createMediaElementSource(this.el)
    this.filters = BANDS.map(f => { const b = this.ctx!.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; return b })
    ;[src, ...this.filters, this.ctx.destination].reduce((a, b) => (a.connect(b as AudioNode), b as AudioNode))
  }
  async play(blob: Blob) {
    this.init(); await this.ctx!.resume()
    if (this.el.src) URL.revokeObjectURL(this.el.src)
    this.el.src = URL.createObjectURL(blob); await this.el.play()
  }
  setEq(g: number[]) { this.init(); this.filters.forEach((f, i) => (f.gain.value = g[i] ?? 0)) }
}
export const engine = new Engine()
