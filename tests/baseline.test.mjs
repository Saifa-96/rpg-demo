import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import test from 'node:test'
import { build } from 'vite'

// Both a normal release and a build named "development" must omit the local-only demo.
for (const mode of ['production', 'development']) {
  test(`the ${mode} build excludes the reference scene and its artwork`, async t => {
    const outDir = await mkdtemp(join(tmpdir(), 'forest-review-build-'))
    t.after(() => rm(outDir, { recursive: true, force: true }))
    const { output } = await build({ root: resolve('apps/game'), mode, logLevel: 'silent', build: { outDir } })
    const privateSource = /\.local-references\/|local-review\/|\/apps\/editor\/|\/src\/baseline\.ts|\/node_modules\/phaser\//
    const chunks = output.filter(file => file.type === 'chunk')
    assert.ok(chunks.some(chunk => chunk.isEntry))
    for (const chunk of chunks) {
      for (const moduleId of chunk.moduleIds) assert.doesNotMatch(moduleId, privateSource)
      assert.ok(!/data:image\/|\.local-references\/|local-review\/|ForestReview|road_traveller_face_arm_v3|side-mount-(left|right)/.test(chunk.code), chunk.fileName)
    }
    const files = await readdir(outDir, { recursive: true })
    assert.ok(files.includes('index.html'))
    assert.ok(!files.some(file => /\.(png|jpe?g|webp|pix)$/i.test(file)), 'review artwork reached the output directory')
  })
}

const forest = resolve('art/scenes/forest')

async function pngSize(file) {
  const png = await readFile(file)
  assert.ok(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), file)
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', file)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

function sceneAsset(folder, name) {
  assert.equal(typeof name, 'string')
  assert.ok(!isAbsolute(name) && name.endsWith('.png'), name)
  const file = resolve(folder, name)
  assert.ok(!relative(folder, file).startsWith('..'), name)
  return file
}

for (const [room, size] of [['camp', [4080, 400]], ['west-entry', [512, 320]], ['clearing', [512, 320]]]) {
  test(`forest room ${room} has all its scene art`, async () => {
    const folder = join(forest, room)
    const sceneFile = join(folder, 'scene.json')
    const { ground, shade, props, blockers, spawn, bike } = JSON.parse(await readFile(sceneFile, 'utf8'))
    assert.deepEqual(await pngSize(sceneAsset(folder, ground)), size)
    if (shade !== undefined) assert.deepEqual(await pngSize(sceneAsset(folder, shade)), size)
    assert.ok(Array.isArray(props) && props.length > 0)
    assert.ok(Array.isArray(blockers) && blockers.length > 0)
    for (const foot of [spawn, bike]) {
      assert.ok(Number.isFinite(foot.x) && foot.x >= 0 && foot.x < size[0])
      assert.ok(Number.isFinite(foot.y) && foot.y >= 0 && foot.y < size[1])
    }
    for (const prop of props) {
      assert.ok([prop.x, prop.y, prop.anchorX, prop.anchorY].every(Number.isFinite), prop.texture)
      if (prop.depth !== undefined) assert.ok(Number.isFinite(prop.depth), prop.texture)
    }
    for (const texture of new Set(props.map(prop => prop.texture))) {
      const [width, height] = await pngSize(sceneAsset(join(forest, 'props'), texture))
      assert.ok(width > 0 && height > 0, texture)
    }
    for (const bounds of blockers) {
      assert.ok([bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite))
      assert.ok(bounds.width > 0 && bounds.height > 0)
    }
  })
}

test('selected actor masters and contact shadow retain their native dimensions', async () => {
  const actors = resolve('art/actors/traveller')
  assert.deepEqual(await pngSize(join(actors, 'design/road_traveller_face_arm_v3.png')), [33, 59])
  assert.deepEqual(await pngSize(join(actors, 'player-shadow.png')), [48, 40])
  for (const side of ['left', 'right']) {
    assert.deepEqual(await pngSize(resolve(`art/vehicles/bicycle/side-mount-${side}.png`)), [50, 37])
  }
})

test('traveller movement clips fit the D sprite sheet and foot anchor', async () => {
  const movement = resolve('art/actors/traveller')
  const { frameWidth, frameHeight, footAnchor, clips } = JSON.parse(await readFile(join(movement, 'traveller.json'), 'utf8'))
  assert.deepEqual([frameWidth, frameHeight], [33, 59])
  assert.deepEqual(footAnchor, [16, 54])
  const [width, height] = await pngSize(join(movement, 'traveller.png'))
  assert.equal(width % frameWidth, 0)
  assert.equal(height % frameHeight, 0)
  const frameCount = (width / frameWidth) * (height / frameHeight)
  for (const facing of ['up', 'down', 'left', 'right']) {
    for (const state of ['idle', 'walk']) {
      const key = `${state}-${facing}`
      const clip = clips[key]
      assert.ok(clip && Number.isFinite(clip.fps) && clip.fps > 0, key)
      assert.ok(clip.frames.length > 0 && clip.frames.every(i => Number.isInteger(i) && i >= 0 && i < frameCount), key)
      if (state === 'walk') assert.ok(new Set(clip.frames).size > 1, key)
      assert.equal(clip.durationsMs.length, clip.frames.length, key)
      assert.ok(clip.durationsMs.every(ms => Number.isFinite(ms) && ms > 0), key)
    }
  }
})

test('the playable static build includes only runtime art for the forest demo', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'forest-demo-'))
  t.after(() => rm(outDir, { recursive: true, force: true }))
  const { output } = await build({ root: resolve('apps/game'), mode: 'demo', logLevel: 'silent', build: { outDir } })
  const chunks = output.filter(file => file.type === 'chunk')
  assert.ok(chunks.some(chunk => chunk.moduleIds.some(id => id.endsWith('/src/baseline.ts'))))
  assert.ok(chunks.some(chunk => chunk.moduleIds.some(id => id.endsWith('/packages/camera/src/index.ts'))))
  for (const chunk of chunks) {
    for (const id of chunk.moduleIds) assert.doesNotMatch(id, /local-review\/|\.local-references\/|\/apps\/editor\/|\/concepts\/|\/design\//)
  }
  const files = await readdir(outDir, { recursive: true })
  assert.equal(files.filter(file => /(?:^|\/)scene-[\w-]+\.json$/.test(file)).length, 3)
  const audioNames = ext => files.filter(file => file.endsWith(ext))
    .map(file => file.slice(file.lastIndexOf('/') + 1).replace(/-[\w-]{8}\.(wav|m4a)$/, '')).sort()
  assert.deepEqual(audioNames('.m4a'), ['breath', 'chain', 'leaves', 'paw-gravel', 'road-theme', 'stomach', 'wheel-gravel', 'wings'])
  assert.deepEqual(audioNames('.wav'), audioNames('.m4a'))
  assert.ok(files.some(file => /(?:^|\/)ride-right-.*\.png$/.test(file)))
  assert.ok(!files.some(file => /\.(pix|md|py)$/.test(file)))
})

test('the desktop game packs scripts and runtime assets into one portable HTML file', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'forest-desktop-'))
  t.after(() => rm(outDir, { recursive: true, force: true }))
  await build({ root: resolve('apps/game'), mode: 'desktop', logLevel: 'silent', build: { outDir } })
  assert.deepEqual(await readdir(outDir), ['index.html'])
  const html = await readFile(join(outDir, 'index.html'), 'utf8')
  assert.ok(!/<script\b[^>]*\ssrc=/i.test(html), 'desktop entry points to an external script')
  for (const mime of ['image/png', 'application/json', 'audio/']) {
    assert.ok(html.includes('data:' + mime), 'missing embedded ' + mime)
  }
})

test('the editor builds with the shared room renderer and no game runtime', async t => {
  const outDir = await mkdtemp(join(tmpdir(), 'forest-editor-build-'))
  t.after(() => rm(outDir, { recursive: true, force: true }))
  const { output } = await build({ root: resolve('apps/editor'), logLevel: 'silent', build: { outDir } })
  const modules = output.filter(file => file.type === 'chunk').flatMap(chunk => chunk.moduleIds)
  assert.ok(modules.some(id => id.endsWith('/packages/scene/src/index.ts')))
  assert.ok(modules.some(id => id.endsWith('/packages/camera/src/index.ts')))
  for (const id of modules) assert.doesNotMatch(id, /\/apps\/game\/|\/art\/(actors|audio|vehicles)\//)
})
