import type Phaser from 'phaser'
import { artUrl } from './art'

export const forestSounds = ['leaves', 'wings', 'stomach', 'breath', 'chain', 'road-theme', 'paw-gravel', 'wheel-gravel'] as const
type ForestSound = typeof forestSounds[number]

export function loadForestAudio(scene: Phaser.Scene) {
  for (const key of forestSounds) {
    scene.load.audio(key, [artUrl(`audio/forest/${key}.m4a`), artUrl(`audio/forest/${key}.wav`)])
  }
}

// Phaser chooses a supported format before requesting it. A failed HTTP request
// needs a separate load to try the other file.
export function retryForestAudio(scene: Phaser.Scene, file: Phaser.Loader.File) {
  if (scene.game.device.audio.wav && file.url === artUrl(`audio/forest/${file.key}.m4a`)) {
    scene.load.audio(file.key, artUrl(`audio/forest/${file.key}.wav`))
  }
}

export function addForestSound(scene: Phaser.Scene, key: ForestSound, config: Phaser.Types.Sound.SoundConfig) {
  if (scene.cache.audio.exists(key)) return scene.sound.add(key, config)
}

export function playForestSound(scene: Phaser.Scene, key: ForestSound, config: Phaser.Types.Sound.SoundConfig) {
  if (scene.cache.audio.exists(key)) scene.sound.play(key, config)
}
