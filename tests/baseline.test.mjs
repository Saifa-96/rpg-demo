import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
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
    const { output } = await build({ mode, logLevel: 'silent', build: { outDir } })
    const privateSource = /\.local-references\/|local-review\/|\/src\/baseline\.ts|\/node_modules\/phaser\//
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

const folder = resolve('local-review/林缘实景')
const sceneFile = join(folder, 'scene.json')

async function pngSize(file) {
  const png = await readFile(file)
  assert.ok(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), file)
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', file)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

function sceneAsset(name) {
  assert.equal(typeof name, 'string')
  assert.ok(!isAbsolute(name) && name.endsWith('.png'), name)
  const file = resolve(folder, name)
  assert.ok(!relative(folder, file).startsWith('..'), name)
  return file
}

test('installed forest review uses native scene art and the selected actor masters', { skip: !existsSync(sceneFile) }, async () => {
  const { ground, shade, props, blockers, spawn, bike } = JSON.parse(await readFile(sceneFile, 'utf8'))
  assert.deepEqual(await pngSize(sceneAsset(ground)), [512, 320])
  if (shade !== undefined) assert.deepEqual(await pngSize(sceneAsset(shade)), [512, 320])
  assert.ok(Array.isArray(props) && props.length > 0)
  assert.ok(Array.isArray(blockers) && blockers.length > 0)
  for (const foot of [spawn, bike]) {
    assert.ok(Number.isFinite(foot.x) && foot.x >= 0 && foot.x < 512)
    assert.ok(Number.isFinite(foot.y) && foot.y >= 0 && foot.y < 320)
  }
  for (const prop of props) {
    assert.ok([prop.x, prop.y, prop.anchorX, prop.anchorY].every(Number.isFinite), prop.texture)
    if (prop.depth !== undefined) assert.ok(Number.isFinite(prop.depth), prop.texture)
  }
  for (const texture of new Set(props.map(prop => prop.texture))) {
    const [width, height] = await pngSize(sceneAsset(texture))
    assert.ok(width > 0 && height > 0, texture)
  }
  for (const bounds of blockers) {
    assert.ok([bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite))
    assert.ok(bounds.width > 0 && bounds.height > 0)
  }
  const actors = resolve('local-review/角色研究/林缘人车')
  assert.deepEqual(await pngSize(join(actors, 'traveller/road_traveller_face_arm_v3.png')), [33, 59])
  assert.deepEqual(await pngSize(join(folder, 'player-shadow.png')), [48, 40])
  for (const side of ['left', 'right']) {
    assert.deepEqual(await pngSize(join(actors, `bicycle/side-mount-${side}.png`)), [50, 37])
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
