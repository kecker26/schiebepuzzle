import { player, aiAllowed } from '../../app/playerProfile'
async function parseApiError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: string }
    if (payload?.error) return payload.error
  } catch {
    // ignore body parsing failure
  }

  return `Fehler (${response.status})`
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  if ((url.includes('/analyze') && !aiAllowed('tags')) || (url.includes('/title') && !aiAllowed('titles'))
    || (url.includes('/win-effect-tags') && !aiAllowed('effects'))) throw Error('Externe Bildanalyse ist deaktiviert.')
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(player ? { 'X-Puzzle-Profile': player } : {}),
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as T
}

export async function requestOk(url: string, init?: RequestInit): Promise<void> {
  const response = await fetch(url, player ? { ...init, headers: { ...init?.headers, "X-Puzzle-Profile": player } } : init)
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
}
