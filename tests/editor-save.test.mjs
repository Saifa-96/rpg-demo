import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { editorRoomFiles } from '../apps/editor/room-files.ts'

test('room saves are atomic and detect overlapping edits from another tab', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'editor-save-'))
  const file = join(dir, 'camp/scene.json')
  await mkdir(join(dir, 'camp'))
  const base = { props: [{ texture: 'tree.png', x: 21, y: 42 }], blockers: [], worldCrop: { left: 79 } }
  await writeFile(file, JSON.stringify(base))
  const server = createServer()
  editorRoomFiles(dir).configureServer({ middlewares: { use: handler => server.on('request', handler) } })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dir, { recursive: true, force: true })
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  const put = moves => fetch(origin + '/__editor/rooms/camp', { method: 'PUT',
    headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ base, moves }) })
  const move = { layer: 'props', index: 0, x: 25, y: 38 }
  assert.equal((await put([move, { ...move, index: 8 }])).status, 400)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), base)
  const responses = await Promise.all([put([move]), put([move])])
  assert.deepEqual(responses.map(r => r.status).sort(), [204, 409])
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {
    ...base, props: [{ ...base.props[0], x: 25, y: 38 }],
  })
})
