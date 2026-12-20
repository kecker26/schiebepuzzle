import { useCallback, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ArrowRightLeft, BellOff, Clock, Grid2X2, Play, Save, Timer } from 'lucide-react'
import { getSavedGamePreviewUrl } from '../services/SaveService.ts'
import { formatDifficultyLabel } from '../utils/puzzleDifficulty.ts'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedDialog from '../motion/AnimatedDialog.tsx'
import type { SavedGameSummary } from '../types/index'
import '../styles/components/recovery-resume-dialog.css'

interface RecoveryResumeDialogProps {
  save: SavedGameSummary
  interruptedAt: number
  onResume: () => void
  onDismiss: () => void
  onDecline: () => void
}

function formatRecoveryDate(timestamp: number): string {
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp)
}

function formatSaveDate(timestamp: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

function formatDuration(totalSeconds: number): string {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(roundedSeconds / 60)
  const seconds = roundedSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

export default function RecoveryResumeDialog({
  save,
  interruptedAt,
  onResume,
  onDismiss,
  onDecline,
}: RecoveryResumeDialogProps) {
  const titleId = 'recovery-resume-title'
  const descriptionId = 'recovery-resume-description'
  const dismissButtonRef = useRef<HTMLButtonElement>(null)

  const difficulty = formatDifficultyLabel(save.config).replace('x', '×')
  const moves = save.moves === 1 ? '1 Zug' : `${save.moves} Züge`
  const recoveryMetaLabel = useMemo(() => {
    return `Unterbrochen am ${formatRecoveryDate(interruptedAt)}`
  }, [interruptedAt])

  const lastAutosaveLabel = useMemo(() => {
    return `Automatisch gespeichert am ${formatSaveDate(save.updatedAt)}`
  }, [save.updatedAt])

  const handleActionKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const actionRow = event.currentTarget.closest<HTMLElement>('.recovery-resume-actions')
    if (!actionRow) {
      return
    }

    const buttons = Array.from(actionRow.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
    const currentIndex = buttons.indexOf(event.currentTarget)
    if (currentIndex < 0) {
      return
    }

    const focusButtonAtIndex = (nextIndex: number) => {
      const targetButton = buttons[nextIndex]
      if (!targetButton) {
        return
      }

      event.preventDefault()
      targetButton.focus({ preventScroll: true })
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        if (currentIndex > 0) {
          focusButtonAtIndex(currentIndex - 1)
        }
        return
      case 'ArrowRight':
      case 'ArrowDown':
        if (currentIndex < buttons.length - 1) {
          focusButtonAtIndex(currentIndex + 1)
        }
        return
      case 'Home':
        focusButtonAtIndex(0)
        return
      case 'End':
        focusButtonAtIndex(buttons.length - 1)
        return
    }
  }, [])

  return (
    <AnimatedDialog
      overlayClassName="recovery-resume-overlay"
      dialogClassName="recovery-resume-dialog"
      titleId={titleId}
      descriptionId={`${descriptionId} recovery-resume-details recovery-resume-keyboard-hint`}
      onClose={onDismiss}
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={dismissButtonRef}
    >
      <p id={descriptionId} className="visually-hidden">Die App wurde während einer aktiven Runde geschlossen.</p>
      <p id="recovery-resume-keyboard-hint" className="visually-hidden">
        Mit den Pfeiltasten wechselst du die Aktion. Pos1 springt zum ersten Button, Ende zum letzten. Escape verschiebt die Entscheidung.
      </p>
      <div className="recovery-resume-card" id="recovery-resume-details">
        <img
          key={save.id}
          className="recovery-resume-preview"
          src={getSavedGamePreviewUrl(save.id)}
          alt=""
          onError={({ currentTarget }) => {
            if (save.previewImage && currentTarget.getAttribute('src') !== save.previewImage) {
              currentTarget.src = save.previewImage
            } else {
              currentTarget.hidden = true
            }
          }}
        />
        <div className="recovery-resume-summary">
          <strong>{save.name}</strong>
          <div className="recovery-resume-metrics">
            <span><Grid2X2 aria-hidden />{difficulty}</span>
            <span><ArrowRightLeft aria-hidden />{moves}</span>
            <span><Timer aria-hidden />{formatDuration(save.elapsedTime)}</span>
          </div>
          <span data-app-tooltip={recoveryMetaLabel}><Save aria-hidden />{lastAutosaveLabel}</span>
          <span className="visually-hidden">{recoveryMetaLabel}</span>
        </div>
      </div>
      <div className="recovery-resume-actions" role="group" aria-label="Wiederherstellungsaktionen">
        <h3 id={titleId}>Runde fortsetzen?</h3>
        <AnimatedButton
          className="recovery-play"
          onClick={onResume}
          onKeyDown={handleActionKeyDown}
          data-page-primary-focus="true"
        >
          <Play aria-hidden /> Jetzt weiterspielen
        </AnimatedButton>
        <AnimatedButton
          ref={dismissButtonRef}
          onClick={onDismiss}
          onKeyDown={handleActionKeyDown}
          aria-labelledby="recovery-later"
          aria-describedby="recovery-later-note"
        >
          <Clock aria-hidden />
          <span>
            <span id="recovery-later">Später</span>
            <small id="recovery-later-note">Beim nächsten Start erneut fragen</small>
          </span>
        </AnimatedButton>
        <AnimatedButton
          onClick={onDecline}
          onKeyDown={handleActionKeyDown}
          aria-labelledby="recovery-decline"
          aria-describedby="recovery-decline-note"
        >
          <BellOff aria-hidden />
          <span>
            <span id="recovery-decline">Nicht mehr fragen</span>
            <small id="recovery-decline-note">Dieser Spielstand bleibt gespeichert.</small>
          </span>
        </AnimatedButton>
      </div>
    </AnimatedDialog>
  )
}
