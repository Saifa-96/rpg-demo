import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import type { Plugin } from 'vite'
import type { Room } from '@rpg/scene'

const forest = fileURLToPath(new URL('../../art/scenes/forest/', import.meta.url))
const route = /^\/__editor\/rooms\/(camp|clearing|west-entry)$/

class SaveError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function readEdits(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 2_000_000) throw new SaveError(413, '房间数据过大')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw new SaveError(400, '房间数据格式错误') }
}

export function editorRoomFiles(directory = forest): Plugin {
  let pending = Promise.resolve()
  return {
    name: 'editor-room-files',
    // The editor owns its in-memory draft. A save must not reload another tab's draft.
    handleHotUpdate({ file }) {
      if (file.startsWith(directory) && file.endsWith('/scene.json')) return []
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const room = route.exec(req.url ?? '')?.[1]
        if (!room) return next()
        try {
          if (req.method !== 'PUT') throw new SaveError(405, '请使用 PUT 保存')
          const origin = req.headers.origin
          if (!origin || new URL(origin).host !== req.headers.host ||
              !['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname) ||
              !req.headers['content-type']?.startsWith('application/json')) {
            throw new SaveError(403, '请从本机编辑器保存')
          }
          const edits = await readEdits(req)
          const path = join(directory, room, 'scene.json')
          const save = pending.then(async () => {
            const current: Room = JSON.parse(await readFile(path, 'utf8'))
            if (!isDeepStrictEqual(current, edits?.base)) throw new SaveError(409, '文件已改动，请导出草稿后刷新')
            if (!Array.isArray(edits.moves)) throw new SaveError(400, '缺少移动记录')
            for (const move of edits.moves) {
              const entries = move?.layer === 'props' ? current.props : move?.layer === 'blockers' ? current.blockers : undefined
              const item = entries && Number.isInteger(move.index) && entries[move.index]
              if (!item || !Number.isSafeInteger(move.x) || !Number.isSafeInteger(move.y)) {
                throw new SaveError(400, '物件或坐标无效')
              }
              item.x = move.x
              item.y = move.y
            }
            const temp = path + '.' + randomUUID() + '.tmp'
            try {
              await writeFile(temp, JSON.stringify(current, null, 2) + '\n', { flag: 'wx' })
              await rename(temp, path)
            } finally { await rm(temp, { force: true }) }
          })
          pending = save.catch(() => {})
          await save
          res.writeHead(204).end()
        } catch (err) {
          res.writeHead(err instanceof SaveError ? err.status : 500, { 'Content-Type': 'text/plain; charset=utf-8' })
            .end(err instanceof SaveError ? err.message : '写入场景文件失败')
        }
      })
    },
  }
}
