import { needsSaveTitle } from '../../app/useSaveTitles.ts'
import { ChevronRight } from 'lucide-react'
import type { KeyboardEventHandler } from 'react'
import type { SavedGameSummary } from '../../types/index'
import { getDifficultyOption } from '../../utils/puzzleDifficulty.ts'
import { useUploadImagePalette } from './uploadImagePalette.ts'
import { formatDate } from './uploadUtils.ts'

interface UploadSavedGameItemProps {
  save: SavedGameSummary
  selected: boolean
  disabled: boolean
  onSelect: () => void
  onKeyDown: KeyboardEventHandler<HTMLButtonElement>
}

export default function UploadSavedGameItem({
  save, selected, disabled, onSelect, onKeyDown,
}: UploadSavedGameItemProps) {
  const { activePalette, paletteStyle } = useUploadImagePalette({
    paletteSource: save.previewImage,
    storedPalette: save.imageTheme ?? null,
  })

  return (
    <li style={paletteStyle} data-image-mood={activePalette?.mood} data-image-palette-source={activePalette?.source}>
      <button type="button" className="save-choice" aria-pressed={selected}
        aria-controls="save-details" data-save-id={save.id} disabled={disabled}
        onClick={onSelect} onKeyDown={onKeyDown}>
        <span className="save-thumbnail">
          <img src={save.previewImage} alt="" />
          {activePalette && (
            <span className="image-card-palette" aria-hidden="true"
              data-app-tooltip={`Lokale Bildstimmung: ${activePalette.mood}.`}>
              <span className="image-card-palette-swatch image-card-palette-swatch-primary" />
              <span className="image-card-palette-swatch image-card-palette-swatch-accent" />
              <span className="image-card-palette-swatch image-card-palette-swatch-glow" />
            </span>
          )}
        </span>
        <span className="save-name">
          <strong title={save.name}>{needsSaveTitle(save) ? 'Ohne Titel' : save.name}</strong>
          <time dateTime={save.updatedAt}>{save.pinned && "Angeheftet · "}{formatDate(save.updatedAt)}</time>
        </span>
        <span className="save-level">
          <strong>{save.config.rows} × {save.config.cols}</strong>
          {getDifficultyOption(save.config)?.label}
        </span>
        <ChevronRight className="save-chevron" aria-hidden="true" />
      </button>
    </li>
  )
}
