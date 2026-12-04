import Phaser from 'phaser'

type Speaker = { x: number; y: number }
type Line = { speaker: Speaker; height: number; pages: string[]; page: number; elapsed: number; quick: boolean; next?: () => void }
const cancelled = Symbol('scene ended')

/** The room owns the performance and its input, timers and speech objects. */
export class RoomDirector {
  private controller?: AbortController
  private line?: Line
  private readonly box: Phaser.GameObjects.Graphics
  private readonly text: Phaser.GameObjects.Text
  private lastText = ''
  private pageWidth = 0
  private pageHeight = 0
  private readonly seen = new WeakSet<KeyboardEvent>()

  constructor(private scene: Phaser.Scene) {
    this.box = scene.add.graphics().setDepth(11000)
    this.text = scene.add.text(0, 0, '', {
      fontFamily: '"PingFang SC", sans-serif', fontSize: '14px', color: '#fff9d9',
      wordWrap: { width: 180, useAdvancedWrap: true },
    }).setDepth(11001).setVisible(false)
    this.text.setInteractive().on('pointerdown', this.advance, this)
    scene.input.keyboard?.on('keydown', this.key, this)
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.updateSpeech, this)
  }

  get active() { return !!this.controller }

  play(action: (director: RoomDirector) => Promise<void>) {
    if (this.active) return false
    const controller = new AbortController()
    this.controller = controller
    void (async () => {
      try { await action(this) }
      catch (error) { if (error !== cancelled) throw error }
      finally { if (this.controller === controller) this.controller = undefined }
    })()
    return true
  }

  private wait(subscribe: (done: () => void) => () => void) {
    const signal = this.controller?.signal
    if (!signal || signal.aborted) return Promise.reject(cancelled)
    return new Promise<void>((resolve, reject) => {
      const cancel = () => { cleanup(); reject(cancelled) }
      const cleanup = subscribe(() => { signal.removeEventListener('abort', cancel); cleanup(); resolve() })
      signal.addEventListener('abort', cancel, { once: true })
    })
  }

  delay(ms: number) {
    return this.wait(done => {
      const timer = this.scene.time.delayedCall(ms, done)
      return () => timer.remove(false)
    })
  }

  during(ms: number, update: (progress: number) => void) {
    return this.wait(done => {
      const tween = this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms,
        onUpdate: current => update(current.getValue() ?? 0),
        onComplete: () => { update(1); done() },
      })
      return () => tween.remove()
    })
  }

  until(reached: () => boolean) {
    if (reached()) return Promise.resolve()
    return this.wait(done => {
      const check = () => { if (reached()) done() }
      this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, check)
      return () => this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, check)
    })
  }

  say(speaker: Speaker, height: number, ...pages: string[]) {
    if (!pages.length) return Promise.resolve()
    return this.wait(done => {
      this.show({ speaker, height, pages, page: 0, elapsed: 0, quick: false, next: done })
      return () => this.hide()
    })
  }

  shout(speaker: Speaker, height: number, words: string) {
    // Quick dialogue originates at the speaker's position at the moment of speech.
    this.show({ speaker: { x: speaker.x, y: speaker.y }, height, pages: [words], page: 0, elapsed: 0, quick: true })
  }

  private show(line: Line) {
    this.hide()
    this.line = line
    this.measurePage(line)
    this.text.setColor(line.quick ? '#fff9d9' : '#333044')
      .setShadow(line.quick ? 1 : 0, line.quick ? 1 : 0, '#392e47', 0, false, line.quick)
      .setOrigin(0).setAlpha(1).setVisible(true)
  }

  private measurePage(line: Line) {
    this.text.setText(line.pages[line.page])
    this.pageWidth = this.text.width
    this.pageHeight = this.text.height
    this.text.setText('')
    this.lastText = ''
  }

  private hide() {
    this.line = undefined
    this.box.clear()
    this.text.setText('').setVisible(false)
    this.lastText = ''
  }

  private key(event: KeyboardEvent) {
    if (event.repeat || this.seen.has(event) || !['Enter','Space'].includes(event.code)) return
    this.seen.add(event)
    this.advance()
  }

  private advance() {
    const line = this.line
    if (!line || line.quick) return
    const duration = Array.from(line.pages[line.page]).length * 42
    if (line.elapsed < duration) { line.elapsed = duration; return }
    if (line.page + 1 === line.pages.length) line.next?.()
    else { line.page++; line.elapsed = 0; this.measurePage(line) }
  }

  private updateSpeech(_time: number, delta: number) {
    const line = this.line
    if (!line) return
    line.elapsed += delta
    if (line.quick && line.elapsed >= 2200) { this.hide(); return }
    const characters = Array.from(line.pages[line.page])
    const words = characters.slice(0, Math.floor(line.elapsed / 42)).join('')
    if (words !== this.lastText) { this.lastText = words; this.text.setText(words) }
    const { x, y } = line.speaker
    const anchor = Math.round(y - line.height)
    this.box.clear()
    if (line.quick) {
      this.text.setPosition(Math.round(x - this.pageWidth / 2), anchor - 15 - Math.min(10, Math.round(line.elapsed / 20)))
      this.text.setAlpha(Phaser.Math.Clamp((2200 - line.elapsed) / 200, 0, 1))
      return
    }
    const bounds = this.scene.cameras.main.worldView
    const w = Math.max(48, this.pageWidth + 14), h = this.pageHeight + 12
    const left = Math.round(Phaser.Math.Clamp(x - 12, bounds.left + 3, bounds.right - w - 3))
    const above = anchor - 7 - h >= bounds.top + 2
    const top = above ? anchor - 7 - h : anchor + 8
    const tail = Phaser.Math.Clamp(x, left + 4, left + w - 8), edge = above ? top + h : top
    this.box.fillStyle(0x46384d).fillRect(left - 1, top - 1, w + 2, h + 2)
      .fillStyle(0xefe1db).fillRect(left, top, w, h)
      .fillTriangle(tail, edge, tail + 7, edge, tail, edge + (above ? 6 : -6))
    this.text.setPosition(left + 7, top + 5)
  }

  destroy() {
    this.controller?.abort()
    this.controller = undefined
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.updateSpeech, this)
    this.scene.input?.keyboard?.off('keydown', this.key, this)
    // Scene shutdown also disposes the display list.
  }
}
