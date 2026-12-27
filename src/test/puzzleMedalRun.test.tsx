import { createRef } from 'react'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PuzzleLeftPanel from '../screens/puzzle/PuzzleLeftPanel.tsx'
import { isKeyboardShortcutBlockedTarget, MEDAL_RUN_LOCK_MESSAGE } from '../screens/puzzle/puzzleScreenUtils.ts'
import { useMedalPracticeNotice } from '../screens/puzzle/useMedalPracticeNotice.ts'

type PuzzleLeftPanelProps = Parameters<typeof PuzzleLeftPanel>[0]

function createActionButtonRefs(): PuzzleLeftPanelProps['actionButtonRefs'] {
  return {
    hint: createRef<HTMLButtonElement>(),
    suggestedMove: createRef<HTMLButtonElement>(),
    preview: createRef<HTMLButtonElement>(),
    ghostPreview: createRef<HTMLButtonElement>(),
    heatmap: createRef<HTMLButtonElement>(),
    tileNumbers: createRef<HTMLButtonElement>(),
    undo: createRef<HTMLButtonElement>(),
    redo: createRef<HTMLButtonElement>(),
    helpTrigger: createRef<HTMLButtonElement>(),
    quit: createRef<HTMLButtonElement>(),
    pause: createRef<HTMLButtonElement>(),
  }
}

function renderPuzzleLeftPanel(overrides: Partial<PuzzleLeftPanelProps> = {}) {
  const noop = vi.fn()

  return render(
    <PuzzleLeftPanel
      config={{ rows: 3, cols: 3 }}
      moveCount={0}
      actionMoves={0}
      optimalMoveSummary="Optimalweg wird berechnet"
      challengeTarget={{
        entryId: 'target-entry',
        completedAt: '2026-06-19T20:00:00.000Z',
        time: 120,
        moves: 80,
        actionMoves: 80,
        assistanceMode: 'clean',
      }}
      assistanceMode="clean"
      elapsedTime={0}
      progressMetrics={null}
      hintPreview={null}
      isComputingSuggestion={false}
      isInteractionLocked={false}
      isPaused={false}
      isPreviewVisible
      isGhostPreviewVisible={false}
      isHeatmapOverlayVisible={false}
      areTileNumbersVisible={false}
      ghostPreviewMode="image"
      ghostPreviewScope="misplaced"
      ghostPreviewMotion="static"
      isGhostPreviewProgressive={false}
      ghostPreviewWeight={56}
      ghostUsageCount={0}
      ghostUsageDurationMs={0}
      heatmapUsageCount={0}
      heatmapMode="classic"
      heatmapIntensity={100}
      areHeatmapDistancesVisible={false}
      heatmapMovePotential={null}
      heatmapTargetPath={null}
      isHeatmapTargetPathVisible={false}
      heatmapPathProgress={null}
      isHeatmapPathDeviationVisible={false}
      moveHistoryLength={1}
      redoHistoryLength={1}
      onShowHint={noop}
      onTogglePause={noop}
      onSuggestedMove={noop}
      onTogglePreview={noop}
      onToggleGhostPreview={noop}
      onToggleHeatmapOverlay={noop}
      onShowTileNumbers={noop}
      onGhostPreviewModeChange={noop}
      onGhostPreviewScopeChange={noop}
      onGhostPreviewMotionChange={noop}
      onToggleGhostPreviewProgressive={noop}
      onGhostPreviewWeightChange={noop}
      onHeatmapModeChange={noop}
      onHeatmapIntensityChange={noop}
      onToggleHeatmapDistances={noop}
      onToggleHeatmapTargetPath={noop}
      onUndo={noop}
      onRedo={noop}
      emptyTileLevel="Standard"
      onEmptyTileLevelChange={noop}
      focusMode={false}
      onToggleFocusMode={noop}
      onQuit={noop}
      onOpenHelp={noop}
      actionButtonRefs={createActionButtonRefs()}
      {...overrides}
    />
  )
}

describe('puzzle round controls', () => {
  it('erlaubt alle Leerfeldstufen auch ohne aktive Hilfen im Medaillenlauf', () => {
    const onEmptyTileLevelChange = vi.fn()
    renderPuzzleLeftPanel({ challengeMode: 'medal', focusMode: true, onEmptyTileLevelChange })
    fireEvent.click(screen.getByText('Darstellung anpassen'))
    const select = screen.getByLabelText('Leerfeld') as HTMLSelectElement
    expect(select.value).toBe('Standard')
    expect(Array.from(select.options, option => option.value)).toEqual(['Dezent', 'Standard', 'Kontrastreich'])
    fireEvent.change(select, { target: { value: 'Kontrastreich' } })
    expect(onEmptyTileLevelChange).toHaveBeenCalledWith('Kontrastreich')
  })

  it('schaltet die Ansicht unabhängig von den gesperrten Spielhilfen um', () => {
    const onToggleFocusMode = vi.fn()
    const onQuit = vi.fn()
    renderPuzzleLeftPanel({ focusMode: true, onToggleFocusMode, onQuit, challengeMode: 'medal' })
    const toggle = screen.getByRole('button', { name: 'Fokus beenden' })
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(toggle)
    expect(onToggleFocusMode).toHaveBeenCalledOnce()
    expect(onQuit).not.toHaveBeenCalled()
  })

  it('meldet den Übergang einmal und unterdrückt den Hinweis bei Wiederaufnahme', () => {
    vi.useFakeTimers()
    try {
      const notice = renderHook(({ practice }) => useMedalPracticeNotice(practice), { initialProps: { practice: false } })
      expect(notice.result.current).toBe(false)
      notice.rerender({ practice: true })
      expect(notice.result.current).toBe(true)
      act(() => vi.advanceTimersByTime(3500))
      expect(notice.result.current).toBe(false)
      notice.rerender({ practice: true })
      expect(notice.result.current).toBe(false)
      notice.unmount()
      const resumed = renderHook(() => useMedalPracticeNotice(true))
      expect(resumed.result.current).toBe(false)
      resumed.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('zeigt bei gespeichertem Geisterbild-Einsatz den Übungsstatus außerhalb der Rundendetails', () => {
    renderPuzzleLeftPanel({
      challengeTarget: {
        entryId: 'target', completedAt: '2026-06-19T20:00:00.000Z',
        time: 120, moves: 80, actionMoves: 80, assistanceMode: 'clean', medalRulesVersion: 2,
      },
      ghostUsageCount: 1,
    })
    expect(screen.getByText('Übungslauf').closest('details')).toBeNull()
    expect(screen.getByText('Medaillenwertung beendet')).toBeTruthy()
    expect(screen.queryByText(/im Blick/)).toBeNull()
    expect(screen.queryByText(/Gold 2:00/)).toBeNull()
  })

  it('keeps main actions outside the disclosures and reserves navigation keys for the open details', () => {
    const onTogglePause = vi.fn()
    const onSuggestedMove = vi.fn()
    renderPuzzleLeftPanel({
      challengeMode: 'soft',
      progressMetrics: { correctTiles: 1, totalTiles: 8, heuristicScore: 5, progressPercent: 13 },
      isHeatmapOverlayVisible: true,
      onTogglePause,
      onSuggestedMove,
    })
    for (const name of ['Pause', 'Hinweis zeigen', 'Zug spielen', 'Zug zurück', 'Zug vor', 'Heatmap aus']) {
      const button = screen.getByRole('button', { name }) as HTMLButtonElement
      expect(button.disabled).toBe(false)
      expect(button.closest('details')).toBeNull()
    }
    const summary = screen.getByLabelText('Leicht 3x3 – Rundendetails')
    fireEvent.click(summary)
    const details = summary.closest('details')!
    expect(details.open).toBe(true)
    expect(isKeyboardShortcutBlockedTarget(details.querySelector('[tabindex="0"]'))).toBe(true)
    const canvas = document.createElement('canvas')
    canvas.dataset.tabActionable = 'true'
    expect(isKeyboardShortcutBlockedTarget(canvas)).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    fireEvent.click(screen.getByRole('button', { name: 'Zug spielen' }))
    expect(onTogglePause).toHaveBeenCalledOnce()
    expect(onSuggestedMove).toHaveBeenCalledOnce()
  })
})

describe('puzzle medal run controls', () => {
  it('places the lock notice between hint and tools and greys out every game aid', () => {
    renderPuzzleLeftPanel()

    const hintPanel = document.querySelector('.puzzle-hint-panel')
    const lockNotice = screen.getByText(MEDAL_RUN_LOCK_MESSAGE).closest('.puzzle-medal-run-lock-note')
    const toolsPanel = document.querySelector('.puzzle-tools-shell')

    expect(hintPanel).toBeTruthy()
    expect(lockNotice).toBeTruthy()
    expect(toolsPanel).toBeTruthy()
    expect(hintPanel!.compareDocumentPosition(lockNotice!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(lockNotice!.compareDocumentPosition(toolsPanel!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(hintPanel?.classList.contains('is-game-aids-locked')).toBe(true)
    expect(toolsPanel?.classList.contains('is-game-aids-locked')).toBe(true)

    for (const name of [
      'Hinweis zeigen',
      'Zug spielen',
      'Vorschau aus',
      'Geisterbild ein',
      'Heatmap ein',
      'Nummern 5s',
      'Zug zurück',
      'Zug vor',
    ]) {
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('uses the actual live forecast for soft challenge copy instead of always naming Gold', () => {
    renderPuzzleLeftPanel({
      challengeMode: 'soft',
      moveCount: 224,
      actionMoves: 224,
      elapsedTime: 348,
      challengeTarget: {
        entryId: 'estimated-target',
        completedAt: '2026-06-29T20:00:00.000Z',
        time: 433,
        moves: 216,
        actionMoves: 216,
        assistanceMode: 'clean',
        synthetic: true,
      },
    })

    expect(screen.getByText('Prognose: Bronze')).toBeTruthy()
    expect(screen.getByText('Ohne Hilfen weiterspielen, um diese Prognose zu sichern.')).toBeTruthy()
    expect(screen.queryByText('Gold bleibt erreichbar, solange der Lauf clean bleibt.')).toBeNull()
  })
})
