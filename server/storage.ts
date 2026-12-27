import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import { copyFile, link, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const scope = new AsyncLocalStorage<string>()
const queues = new Map<string, Promise<void>>()
export const inDirectory = <T>(directory: string, action: () => Promise<T>) => scope.run(directory, action)
export const dataDir = () => {
  const dir = scope.getStore()
  if (!dir) throw Error('Speicherort fehlt.')
  return dir
}

async function exists(file: string) {
  try { await stat(file); return true } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    return false
  }
}

// Only names reserved by this module are recovered. Never replace a visible generation.
async function recover(dir: string) {
  if (!await exists(dir) && await exists(dir + '.previous')) await rename(dir + '.previous', dir)
}

export async function withStorage<T>(dir: string, action: () => Promise<T>) {
  const previous = queues.get(dir) ?? Promise.resolve()
  const run = previous.then(async () => {
    await recover(dir)
    await mkdir(dir, { recursive: true })
    for (const name of await readdir(dir)) {
      if (/^[a-zA-Z0-9_-]+\.previous$/.test(name)) await recover(path.join(dir, name.slice(0, -9)))
    }
    return inDirectory(dir, action)
  })
  const pending = run.then(() => {}, () => {})
  queues.set(dir, pending)
  try { return await run } finally { if (queues.get(dir) === pending) queues.delete(dir) }
}

export async function atomicFile(file: string, value: string | Buffer) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temp, value, { flag: 'wx', flush: true })
    if (file.endsWith('.json') && await exists(file)) {
      const current = await readFile(file, 'utf8')
      try { JSON.parse(current) } catch {
        throw Error('Beschädigte Datei bleibt erhalten: ' + path.basename(file) + '. Bitte ein Backup wiederherstellen.')
      }
      await copyFile(file, temp + '.copy')
      await rename(temp + '.copy', file + '.previous-json')
    }
    await rename(temp, file)
  } finally {
    await rm(temp, { force: true })
    await rm(temp + '.copy', { force: true })
  }
}

export async function replaceDirectory(dir: string, populate: (stage: string) => Promise<void>) {
  const stage = dir + '.' + randomUUID() + '.stage'
  const previous = dir + '.previous'
  await recover(dir)
  await mkdir(stage)
  try {
    await populate(stage)
    if (await exists(dir)) {
      await rm(previous, { recursive: true, force: true })
      await rename(dir, previous)
    }
    try { await rename(stage, dir) } catch (e) {
      await recover(dir)
      throw e
    }
  } finally { await rm(stage, { recursive: true, force: true }) }
}

export async function commitSave(dir: string, meta: object, progress: object, images?: [string, string]) {
  await replaceDirectory(dir, async stage => {
    for (const [i, name] of ['image.txt', 'cropped-image.txt'].entries()) {
      const target = path.join(stage, name)
      const source = path.join(dir, name)
      if (images) await writeFile(target, images[i], { flush: true })
      else await link(source, target).catch(() => copyFile(source, target))
    }
    const generation = randomUUID()
    await writeFile(path.join(stage, 'meta.json'), JSON.stringify({...meta, generation}, null, 2), { flush: true })
    await writeFile(path.join(stage, 'progress.json'), JSON.stringify({...progress, generation}), { flush: true })
  })
}

export async function removeSaveDirectory(dir: string) {
  await rm(dir + '.previous', { recursive: true, force: true })
  await rm(dir, { recursive: true, force: true })
}
