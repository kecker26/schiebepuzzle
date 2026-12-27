function read(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}
const id = read('puzzle-player') ?? ''
export const player = /^[a-f0-9-]{36}$/.test(id) ? id : ''
export const playerKey = (name: string) => player ? name + '.' + player : name
export function loadPreference<T>(name: string, initial: T): T {
  try { return JSON.parse(read(playerKey(name)) ?? 'null') ?? initial } catch { return initial }
}
export function preference(name: string, value: unknown) {
  localStorage.setItem(playerKey(name), JSON.stringify(value))
}
export function aiAllowed(task: 'titles' | 'tags' | 'effects') {
  return !loadPreference('localOnly', false) && loadPreference('ai-' + task, true)
}
