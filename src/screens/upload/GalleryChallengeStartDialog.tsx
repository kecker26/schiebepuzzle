import { ArrowRightLeft, ChevronDown, Clock, Medal, ShieldCheck, Trophy, X } from 'lucide-react'
import { useRef } from 'react'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import type { SolvedGalleryEntry } from '../../types/index.ts'
import {
  CHALLENGE_DIAMOND_IMPROVEMENT_PERCENT,
  CHALLENGE_GOLD_IMPROVEMENT_PERCENT,
  formatChallengeMedalLabel,
  getChallengeDiamondTargets,
  getChallengeGoldTargets,
  getChallengeMedalAvailability,
  getChallengeMedalEmoji,
} from '../../utils/galleryChallenge.ts'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import GalleryStartBoardPreview from './GalleryStartBoardPreview.tsx'
import { formatTime, STATS_DIFFICULTY_COLORS } from './uploadUtils.ts'

interface GalleryChallengeStartDialogProps {
  target: SolvedGalleryEntry
  onCancel: () => void
  onConfirm: () => void
}

export default function GalleryChallengeStartDialog({
  target,
  onCancel,
  onConfirm,
}: GalleryChallengeStartDialogProps) {
  const startButtonRef = useRef<HTMLButtonElement>(null)
  const level = DIFFICULTY_OPTIONS.findIndex(option =>
    option.rows === target.config.rows && option.cols === target.config.cols
  )
  const available = getChallengeMedalAvailability(target)
  const strict = { time: target.time - 1, moves: target.moves - 1 }
  const rules = [
    { medal: 'bronze', condition: 'Genau ein Ziel', limits: strict },
    { medal: 'silver', condition: 'Beide Ziele', limits: strict },
    { medal: 'gold', condition: `Beide −${CHALLENGE_GOLD_IMPROVEMENT_PERCENT} %`, limits: getChallengeGoldTargets(target) },
    { medal: 'diamond', condition: `Beide −${CHALLENGE_DIAMOND_IMPROVEMENT_PERCENT} %`, limits: getChallengeDiamondTargets(target) },
  ] as const

  return (
    <AnimatedDialog
      overlayClassName="gallery-challenge-start-overlay"
      dialogClassName="gallery-challenge-start-dialog"
      titleId="gallery-challenge-start-title"
      descriptionId="gallery-challenge-start-description"
      onClose={onCancel}
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={startButtonRef}
    >
      <header className="challenge-head">
        <h3 id="gallery-challenge-start-title">Vorlage herausfordern</h3>
        <button type="button" className="run-control" onClick={onCancel} aria-label="Challenge-Dialog schließen">
          <X aria-hidden="true" />
        </button>
      </header>
      <p className="gallery-sr" id="gallery-challenge-start-description">
        Du spielst denselben gespeicherten Startzustand und misst dich direkt mit diesem Lauf.
        Zielzeit {formatTime(target.time)}, {target.moves} Netto-Züge. Medaillen nur ohne Hilfen.
      </p>
      <div className="challenge-content">
        <div className="challenge-target" aria-label="Zielwerte der Challenge">
          <GalleryStartBoardPreview entry={target} className="gallery-challenge-start-board" />
          <div className="challenge-level">
            Startbrett
            <span><i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />{formatDifficultyLabel(target.config)}</span>
          </div>
          <div className="challenge-metric">
            <Clock aria-hidden="true" />
            <span>Zielzeit<strong>{formatTime(target.time)}</strong></span>
          </div>
          <div className="challenge-metric">
            <ArrowRightLeft aria-hidden="true" />
            <span>Netto-Züge<strong>{target.moves}</strong></span>
          </div>
        </div>

        <details className="challenge-rules" open>
          <summary>
            <Medal aria-hidden="true" />Medaillen-Regeln<ChevronDown aria-hidden="true" />
          </summary>
          <table aria-label="Grenzwerte für Medaillen">
            <thead>
              <tr>
                <th scope="col">Medaille</th>
                <th scope="col">Bedingung</th>
                <th scope="col">Zeit bis</th>
                <th scope="col">Züge bis</th>
              </tr>
            </thead>
            <tbody>
              {rules.map(({ medal, condition, limits }) => (
                <tr key={medal}>
                  <th scope="row">
                    <span aria-hidden="true">{getChallengeMedalEmoji(medal)}</span>
                    {formatChallengeMedalLabel(medal)}
                  </th>
                  <td>{condition}</td>
                  {available[medal] ? (
                    <>
                      <td>{limits.time >= 0 ? formatTime(limits.time) : '–'}</td>
                      <td>{limits.moves >= 1 ? limits.moves : '–'}</td>
                    </>
                  ) : <td colSpan={2}>Nicht erreichbar</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <p className="challenge-note" role="note">
          <ShieldCheck aria-hidden="true" />Medaillen nur ohne Hilfen.
        </p>
      </div>

      <footer className="challenge-actions">
        <AnimatedButton className="run-control" onClick={onCancel}>Abbrechen</AnimatedButton>
        <AnimatedButton ref={startButtonRef} className="run-control run-primary" onClick={onConfirm} data-page-primary-focus="true">
          <Trophy aria-hidden="true" />Challenge starten
        </AnimatedButton>
      </footer>
    </AnimatedDialog>
  )
}
