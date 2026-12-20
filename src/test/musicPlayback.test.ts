import { afterEach, describe, expect, it, vi } from 'vitest'
import MusicPlaybackController from '../services/MusicPlaybackController.ts'
import MusicProviderCoordinator from '../services/music/MusicProviderCoordinator.ts'
import JamendoMusicProvider from '../services/music/providers/JamendoMusicProvider.ts'
import OpenverseMusicProvider from '../services/music/providers/OpenverseMusicProvider.ts'
import { formatCreativeCommonsLicense } from '../services/music/providerUtils.ts'
import { LOCAL_FALLBACK_TRACKS } from '../services/music/localFallbackTracks.ts'
import { requestNextMusicTrack } from '../services/MusicService.ts'

vi.mock('../services/MusicService.ts', () => ({ requestNextMusicTrack: vi.fn() }))

const remote = {
  ...LOCAL_FALLBACK_TRACKS[0], id: 'jamendo:1', provider: 'jamendo' as const,
  providerLabel: 'Jamendo', audioUrl: 'https://example.org/music.mp3', isFallback: false,
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.mocked(requestNextMusicTrack).mockReset()
  localStorage.removeItem('schiebepuzzle.musicMuted')
})

describe('Musikquellen', () => {
  it('gibt den Ersatzanbietern nach einem Jamendo-Timeout ein eigenes Zeitfenster', async () => {
    vi.useFakeTimers()
    vi.spyOn(JamendoMusicProvider.prototype, 'pickTrack').mockReturnValue(new Promise(() => {}))
    vi.spyOn(OpenverseMusicProvider.prototype, 'pickTrack').mockResolvedValue({ ...remote, provider: 'openverse' })
    const request = new MusicProviderCoordinator('test').pickTrack({ styleId: 'piano-focus', excludeTrackIds: [] })
    await vi.advanceTimersByTimeAsync(4501)
    expect(await request).toMatchObject({ attemptedProviders: ['jamendo', 'openverse'], usedFallback: false })
  })

  it('erkennt die Lizenz und berücksichtigt Stil-Tags bei Openverse', async () => {
    expect(formatCreativeCommonsLicense('https://creativecommons.org/licenses/by-nc-nd/3.0/')).toBe('CC BY-NC-ND')
    const result = {
      id: '42', title: 'Winter', creator: 'Anna', tags: [{ name: 'piano' }],
      url: 'https://example.org/winter.mp3', category: 'music', duration: 123000,
    }
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ results: [result] })))
    expect(await new OpenverseMusicProvider().pickTrack('piano-focus', [])).toMatchObject({ title: 'Winter' })
  })

  it('beendet einen hängenden Stream und startet das lokale Stück', async () => {
    vi.useFakeTimers()
    const players: Player[] = []
    class Player extends EventTarget {
      src = ''
      paused = true
      readyState = 4
      get currentTime() { return Date.now() / 1000 }
      set currentTime(_value: number) { /* Zeit wird durch die Testuhr gesteuert. */ }
      load() { /* Kein Netzwerk im Test. */ }
      removeAttribute() { this.src = '' }
      pause() { this.paused = true }
      play() {
        players.push(this)
        this.paused = false
        return this.src === remote.audioUrl ? new Promise<void>(() => {}) : Promise.resolve()
      }
    }
    vi.stubGlobal('Audio', Player)
    vi.mocked(requestNextMusicTrack).mockResolvedValue({ track: remote, attemptedProviders: ['jamendo'], usedFallback: false })
    const controller = new MusicPlaybackController()
    controller.setMusicMuted(false)
    controller.activate()
    await vi.advanceTimersByTimeAsync(9500)
    expect(players[0]).not.toHaveProperty('crossOrigin')
    expect(players[0].paused).toBe(true)
    expect(players[1].src).toMatch(/^\/audio\/music\//)
    expect(controller.getMusicPlaybackStatusSnapshot().state).toBe('fallback')
    controller.setMusicMuted(true)
    expect(players[1].paused).toBe(true)
  })
})
