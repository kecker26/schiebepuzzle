import type { FormEvent, KeyboardEvent, MouseEvent, Ref, RefObject } from 'react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import { Image, Shuffle, Sparkles, Upload, X } from 'lucide-react'
import lake from '../../assets/selection-lake.webp'
import fox from '../../assets/selection-fox.webp'
import castle from '../../assets/selection-castle.webp'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedStaggerGroup from '../../motion/AnimatedStaggerGroup.tsx'
import AsyncStatusPanel from '../../motion/AsyncStatusPanel.tsx'
import BusyIndicator from '../../motion/BusyIndicator.tsx'

interface UploadMenuCardsProps {
  fileInputRef: RefObject<HTMLInputElement>
  promptInputRef?: RefObject<HTMLTextAreaElement>
  primaryActionRef?: Ref<HTMLButtonElement>
  isDragActive: boolean
  isFetchingRandom: boolean
  isGeneratingPromptImage: boolean
  randomQueryValue?: string
  promptValue: string
  onFetchRandomImage: (query?: string) => Promise<void> | void
  onRandomQueryChange?: (value: string) => void
  onPromptValueChange: (value: string) => void
  onGeneratePromptImage: () => Promise<void> | void
}

export default function UploadMenuCards({
  fileInputRef,
  promptInputRef,
  primaryActionRef,
  isDragActive,
  isFetchingRandom,
  isGeneratingPromptImage,
  randomQueryValue = '',
  promptValue,
  onFetchRandomImage,
  onRandomQueryChange = () => undefined,
  onPromptValueChange,
  onGeneratePromptImage,
}: UploadMenuCardsProps) {
  const randomQuery = randomQueryValue

  const handleRandomSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void onFetchRandomImage(randomQuery)
  }

  const handleRandomCardClick = (event: MouseEvent<HTMLFormElement>) => {
    if (isFetchingRandom) return
    if (event.target instanceof Element && event.target.closest('input, button, textarea, select, label')) {
      return
    }

    void onFetchRandomImage(randomQuery)
  }

  const handleRandomClear = () => {
    onRandomQueryChange('')
  }

  const handlePromptSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void onGeneratePromptImage()
  }

  const handlePromptKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.key !== 'Enter' && event.key !== 'NumpadEnter') || event.shiftKey) {
      return
    }

    event.preventDefault()
    void onGeneratePromptImage()
  }

  return (
    <AnimatedStaggerGroup className="selection-cards" level="medium" onKeyDown={handleDirectionalFocusNavigation}>
      <AnimatedButton
        ref={primaryActionRef}
        className="selection-card selection-file"
        interaction="none"
        data-upload-context="image-card"
        data-page-primary-focus="true"
        onClick={() => fileInputRef.current?.click()}
        reveal
        revealLevel="medium"
      >
        <img src={lake} alt="" draggable={false} />
        <span className="selection-title">{isDragActive ? 'Bild hier ablegen' : 'Foto hochladen'}</span>
        <span className="selection-drop">
          <Upload aria-hidden="true" />
          {isDragActive ? 'JPG, PNG, WebP oder GIF' : 'Datei hineinziehen oder mit Strg+V einfügen'}
        </span>
        <span className="selection-action">
          <Image aria-hidden="true" />
          {isDragActive ? 'Jetzt ablegen' : 'Foto auswählen'}
        </span>
      </AnimatedButton>

      <form
        className="selection-card selection-random"
        aria-busy={isFetchingRandom}
        onClick={handleRandomCardClick}
        onSubmit={handleRandomSubmit}
      >
        <img src={fox} alt="" draggable={false} />
        <span className="selection-title">
          {isFetchingRandom ? 'Wird geladen...' : 'Zufälliges Bild'}
        </span>
        {isFetchingRandom ? (
          <AsyncStatusPanel
            compact
            floating
            title={randomQuery.trim() ? `Suche Motiv zu "${randomQuery.trim()}"` : 'Suche ein zufälliges Motiv'}
            detail="Bildquellen werden nacheinander abgefragt und geprüft."
            longWaitDetail="Die Bildsuche läuft noch. Langsame oder nicht erreichbare Quellen werden automatisch übersprungen."
          />
        ) : null}
        <div className="selection-search">
          <label htmlFor="random-image-query-input">Suchbegriffe</label>
          <div
            className="selection-search-field"
            data-app-tooltip="Optionales Thema, Motiv oder Stil für die Online-Bildsuche."
            data-app-tooltip-align="start"
          >
            <input
              id="random-image-query-input"
              type="search"
              value={randomQuery}
              onChange={(event) => onRandomQueryChange(event.target.value)}
              placeholder="Leer = echter Zufall"
              disabled={isFetchingRandom}
            />
            <button
              type="button"
              aria-label="Suchbegriffe löschen"
              onClick={handleRandomClear}
              disabled={!randomQuery.trim() || isFetchingRandom}
              data-app-tooltip="Suchbegriffe löschen und wieder echten Zufall nutzen."
              data-app-tooltip-align="end"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        </div>
        <button
          className="selection-action"
          type="submit"
          aria-label={isFetchingRandom ? 'Zufälliges Bild wird geladen' : 'Zufälliges Bild starten'}
          disabled={isFetchingRandom}
          data-app-tooltip="Online-Motiv laden und direkt zum Zuschnitt wechseln."
          data-app-tooltip-align="end"
        >
          <Shuffle aria-hidden="true" />
          {isFetchingRandom ? <BusyIndicator label="Suche Motiv ..." /> : randomQuery.trim() ? 'Bild suchen' : 'Zufallsbild laden'}
        </button>
      </form>

      <form
        className="selection-card selection-prompt"
        aria-busy={isGeneratingPromptImage}
        onSubmit={handlePromptSubmit}
      >
        <img src={castle} alt="" draggable={false} />
        <label className="selection-title" htmlFor="prompt-image-input">
          Bild per Prompt <span aria-hidden="true">KI</span>
        </label>
        {isGeneratingPromptImage ? (
          <AsyncStatusPanel
            compact
            floating
            title="KI erstellt dein Puzzle-Bild"
            phase="Prompt wird verarbeitet und das Motiv gerendert."
            longWaitDetail="Die Bildgenerierung läuft noch. Aufwendige Motive benötigen gelegentlich etwas mehr Zeit."
          />
        ) : null}
        <textarea
          ref={promptInputRef}
          id="prompt-image-input"
          data-upload-context="prompt-field"
          value={promptValue}
          onChange={(event) => onPromptValueChange(event.target.value)}
          onKeyDown={handlePromptKeyDown}
          rows={3}
          maxLength={1000}
          placeholder="z. B. Bergsee bei Sonnenaufgang"
          disabled={isGeneratingPromptImage}
          data-app-tooltip="Beschreibe Motiv, Stil, Licht und Stimmung. Enter erstellt das Bild."
          data-app-tooltip-align="start"
        />
        <button
          className="selection-action"
          type="submit"
          disabled={isGeneratingPromptImage}
          data-app-tooltip="Prompt-Bild erzeugen und danach im Zuschnitt weiterarbeiten."
          data-app-tooltip-align="end"
        >
          <Sparkles aria-hidden="true" />
          {isGeneratingPromptImage ? <BusyIndicator label="Erstelle Bild ..." /> : 'Bild erstellen'}
        </button>
      </form>
    </AnimatedStaggerGroup>
  )
}
