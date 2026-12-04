import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { build } from 'vite'
import { artAssets } from '../vite.art.ts'

test('a scene importing only the road dog can preload and animate separate instances', async () => {
  const { output } = await build({
    configFile: false,
    plugins: [artAssets()],
    logLevel: 'silent',
    base: '/',
    build: {
      write: false, assetsInlineLimit: 0,
      rolldownOptions: {
        input: resolve('packages/characters/src/road-dog.ts'),
        preserveEntrySignatures: 'strict',
      },
    },
  })
  const textures = ['dog-rest', 'dog-up', 'dog-walk-left', 'dog-run-right', 'dog-feed']
  const files = output.filter(f => f.type === 'asset').map(f => f.fileName)
  assert.deepEqual(files.map(f => f.replace(/^assets\//, '').replace(/-[\w-]{8}\.png$/, '')).sort(), textures.toSorted())
  const entry = output.find(f => f.type === 'chunk' && f.isEntry)
  const { roadDog } = await import('data:text/javascript;base64,' + Buffer.from(entry.code).toString('base64'))
  const queued = []
  const loaded = new Set()
  const animations = new Map()
  const scene = {
    textures: { exists: key => loaded.has(key) },
    load: { spritesheet: (key, url, cell) => queued.push({ key, url, cell }) },
    anims: {
      get: key => animations.get(key),
      exists: key => animations.has(key),
      create: clip => animations.set(clip.key, clip),
      generateFrameNumbers: key => [key],
    },
    add: { sprite: () => ({
      setName() { return this }, setDisplayOrigin() { return this }, setDepth() { return this },
      setState(s) { this.state = s; return this }, play(key) { this.animation = key; return this },
    }) },
  }
  roadDog.preload(scene)
  assert.deepEqual(roadDog.states, ['rest', 'stand', 'walk', 'run', 'feed'])
  assert.deepEqual(queued.map(item => item.key), textures)
  for (const item of queued) {
    assert.ok(files.some(f => item.url.endsWith(f)))
    assert.deepEqual(item.cell, { frameWidth: 64, frameHeight: 48 })
    loaded.add(item.key)
  }
  roadDog.preload(scene)
  assert.equal(queued.length, 5)
  const dog = roadDog.spawn(scene, 10, 20)
  const other = roadDog.spawn(scene, 30, 40, 'feed')
  assert.equal(dog.play('run'), false)
  assert.equal(dog.sprite.animation, 'dog-rest')
  assert.ok(dog.play('stand') && dog.play('run'))
  assert.equal(dog.sprite.animation, 'dog-run-right')
  assert.equal(animations.get('dog-run-right').frameRate, 11.63)
  assert.equal(other.state, 'feed')
  animations.set('dog-walk-left', { frameRate: 3 })
  assert.equal(dog.play('walk'), true)
  assert.equal(animations.get(dog.sprite.animation).frameRate, 6)
  assert.equal(animations.get('dog-walk-left').frameRate, 3)
})
