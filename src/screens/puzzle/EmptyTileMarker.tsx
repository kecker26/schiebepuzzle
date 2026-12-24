import type { PuzzleConfig, PuzzleState } from '../../types'

export const emptyTileLevels = ['Dezent', 'Standard', 'Kontrastreich'] as const
export type EmptyTileLevel = typeof emptyTileLevels[number]
const preference = 'schiebepuzzle.emptyTileLevel'

export function readEmptyTileLevel(): EmptyTileLevel {
  try {
    const saved = localStorage.getItem(preference)
    return emptyTileLevels.find(level => level === saved) ?? 'Standard'
  } catch {
    return 'Standard'
  }
}

export function saveEmptyTileLevel(level: EmptyTileLevel) {
  try {
    localStorage.setItem(preference, level)
  } catch {
    // The selection still applies to the current game without storage.
  }
}

interface MarkerProps {
  state: PuzzleState
  config: PuzzleConfig
  level: EmptyTileLevel
  hoverId: string | null
  moving: boolean
}

export default function EmptyTileMarker({ state, config, level, hoverId, moving }: MarkerProps) {
  const { emptyRow, emptyCol, emptyIndex, isSolved } = state
  const tile = hoverId ? state.tiles.find(entry => entry.id === hoverId) : undefined
  const dx = tile ? tile.col - emptyCol : 0
  const dy = tile ? tile.row - emptyRow : 0
  const edge = Math.abs(dx) + Math.abs(dy) === 1
    ? dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'bottom' : 'top'
    : undefined

  return (
    <div
      aria-hidden="true"
      className="empty-tile-marker"
      data-level={level}
      data-edge={edge}
      data-hover={tile?.isEmpty || undefined}
      data-solved={isSolved || undefined}
      hidden={moving}
      style={{
        left: `${100 * emptyCol / config.cols}%`, top: `${100 * emptyRow / config.rows}%`,
        width: `${100 / config.cols}%`, height: `${100 / config.rows}%`,
      }}
    >
      <div className="empty-tile-rim">
        <div className="empty-tile-corners"><i /><i /><i /><i /></div>
        <div className="empty-tile-edge" />
        {!isSolved && <div key={emptyIndex} className="empty-tile-flash" />}
      </div>
    </div>
  )
}
