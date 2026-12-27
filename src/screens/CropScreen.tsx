import {inspectTiles} from '../services/motifPreview'
import { Check, Hand } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { type AppContextMenuHandler, type AppContextMenuRequest } from '../app/appContextMenu.ts'
import { handleDirectionalFocusNavigation } from '../app/directionalFocusNavigation.ts'
import StartScreenBrand from '../components/StartScreenBrand.tsx'
import { isEditableTarget } from '../app/keyboardShortcutUtils.ts'
import CropScreenIcon from '../components/CropScreenIcon.tsx'
import CompactContextMenu, { type ContextMenuItem, type ContextMenuPosition } from '../components/CompactContextMenu.tsx'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedReveal from '../motion/AnimatedReveal.tsx'
import AnimatedStaggerGroup from '../motion/AnimatedStaggerGroup.tsx'
import AsyncStatusPanel from '../motion/AsyncStatusPanel.tsx'
import {
  clampCropTransform,
  createDefaultCropTransform,
  CropTransform,
  exportCroppedImage,
  exportFullImage,
  getCropViewportSize,
} from '../services/CropService.ts'
import { type RandomImageSourceInfo } from '../services/RandomImageService.ts'
import ErrorToast from '../components/ErrorToast.tsx'
import '../styles/screens/start.css'
import '../styles/screens/crop.css'
import { PuzzleConfig } from '../types/index'
import { shouldPreserveNativeContextMenu } from '../utils/contextWindow.ts'
import { DIFFICULTY_OPTIONS } from '../utils/puzzleDifficulty.ts'

interface CropScreenProps {
  image: string
  config: PuzzleConfig
  onOpenHelp: () => void
  registerAppContextMenuHandler: (handler: AppContextMenuHandler | null) => void
  isRandomImage?: boolean
  isFetchingRandom?: boolean
  randomImageError?: string | null
  randomImageSource?: RandomImageSourceInfo | null
  randomImageQuery?: string
  onRandomImageQueryChange?: (query: string) => void
  onFetchNewRandomImage?: (query?: string) => void
  initialTransform?: CropTransform | null
  initialUseFullImage?: boolean
  replayCropTransform?: CropTransform | null
  onSessionDraftChange?: (draft: {
    transform: CropTransform
    useFullImage: boolean
  }) => void
  onConfigChange: (rows: number, cols: number) => void
  onCropConfirmed: (croppedImageSrc: string, cropDraft: {
    transform: CropTransform
    useFullImage: boolean
  }) => void
  onBack: () => void
  onGoToStartScreen: () => void
}

export default function CropScreen({
  image,
  config,
  onOpenHelp,
  registerAppContextMenuHandler,
  isRandomImage,
  isFetchingRandom,
  randomImageError,
  randomImageSource,
  randomImageQuery = '',
  onRandomImageQueryChange,
  onFetchNewRandomImage,
  initialTransform = null,
  initialUseFullImage = false,
  replayCropTransform = null,
  onSessionDraftChange,
  onConfigChange,
  onCropConfirmed,
  onBack,
  onGoToStartScreen,
}: CropScreenProps) {
  const KEYBOARD_MOVE_STEP = 24
  const KEYBOARD_MOVE_STEP_LARGE = 72
  const KEYBOARD_ZOOM_STEP = 0.1
  const KEYBOARD_ZOOM_STEP_LARGE = 0.25
  const screenRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const previewStageRef = useRef<HTMLDivElement>(null)
  const activeDifficultyButtonRef = useRef<HTMLButtonElement>(null)
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null)
  const initialTransformRef = useRef<CropTransform | null>(initialTransform)
  const initialUseFullImageRef = useRef(initialUseFullImage)
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null)
  const [transform, setTransform] = useState<CropTransform>(() => initialTransform ?? createDefaultCropTransform())
  const [useFullImage, setUseFullImage] = useState(initialUseFullImage)
  const transformRef = useRef(transform)
  const useFullImageRef = useRef(useFullImage)
  const replayCropTransformRef = useRef<CropTransform | null>(replayCropTransform)
  const replayUseFullImageRef = useRef(initialUseFullImage)
  const [isUsingOriginalCrop, setIsUsingOriginalCrop] = useState(Boolean(replayCropTransform))
  const [isDragging, setIsDragging] = useState(false)
  const [imageLoadError, setImageLoadError] = useState(false)
  const [contextMenuPosition, setContextMenuPosition] = useState<ContextMenuPosition | null>(null)

  const zoomPercent = Math.round((transform.zoom - 1) * 100)
  const cropAspectRatio = 1
  const viewportSize = useMemo(() => getCropViewportSize(cropAspectRatio), [])
  const previewTileCount = config.rows * config.cols
  const fullImageRotationDeg = ((transform.rotationDeg % 360) + 360) % 360
  const hasReplayCrop = replayCropTransform !== null
  const trimmedRandomImageQuery = randomImageQuery.trim()

  useEffect(() => {
    initialTransformRef.current = initialTransform
    initialUseFullImageRef.current = initialUseFullImage
  }, [initialTransform, initialUseFullImage])

  useEffect(() => {
    if (replayCropTransformRef.current !== replayCropTransform) {
      replayCropTransformRef.current = replayCropTransform
      replayUseFullImageRef.current = initialUseFullImage
    }

    setIsUsingOriginalCrop(Boolean(replayCropTransform))
  }, [initialUseFullImage, replayCropTransform])

  useEffect(() => {
    transformRef.current = transform
  }, [transform])

  useEffect(() => {
    useFullImageRef.current = useFullImage
  }, [useFullImage])

  useEffect(() => {
    let isCancelled = false

    setSourceImage(null)
    setImageLoadError(false)
    const loadedImage = new Image()
    loadedImage.onload = () => {
      if (isCancelled) return
      setSourceImage(loadedImage)
      const initial = initialTransformRef.current ?? createDefaultCropTransform()
      const nextTransform = initialUseFullImageRef.current
        ? initial
        : clampCropTransform(loadedImage, viewportSize.width, viewportSize.height, initial).transform
      transformRef.current = nextTransform
      useFullImageRef.current = initialUseFullImageRef.current
      setTransform(nextTransform)
      setUseFullImage(initialUseFullImageRef.current)
      dragRef.current = null
      setIsDragging(false)
    }
    loadedImage.onerror = () => {
      if (isCancelled) return
      setSourceImage(null)
      setImageLoadError(true)
    }
    loadedImage.src = image

    return () => {
      isCancelled = true
    }
  }, [image, viewportSize])

  useEffect(() => {
    onSessionDraftChange?.({
      transform,
      useFullImage,
    })
  }, [onSessionDraftChange, transform, useFullImage])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      activeDifficultyButtonRef.current?.focus({ preventScroll: true })
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [])

  useEffect(() => {
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented
        || event.altKey
        || event.ctrlKey
        || event.metaKey
      ) {
        return
      }

      const activeElement = document.activeElement
      if (
        !(activeElement instanceof HTMLElement)
        || !screenRef.current?.contains(activeElement)
      ) {
        return
      }

      if (isEditableTarget(event.target)) {
        return
      }

      if (event.key.toLowerCase() === 'b') {
        event.preventDefault()
        if (event.repeat) return

        previewStageRef.current?.focus({ preventScroll: true })
        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        onBack()
      }
    }

    window.addEventListener('keydown', handleWindowKeyDown)
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown)
    }
  }, [onBack])

  // The frame uses the same fixed coordinate space as export and saved drafts.
  // Show the original photo beyond its edges without changing the saved crop.
  const preview = sourceImage && !useFullImage
    ? clampCropTransform(sourceImage, viewportSize.width, viewportSize.height, transform)
    : null
  const isQuarterTurn = fullImageRotationDeg % 180 === 90
  const imageRatio = sourceImage ? sourceImage.width / sourceImage.height : 1
  const frameRatio = useFullImage ? (isQuarterTurn ? 1 / imageRatio : imageRatio) : 1
  const photoStyle = {
    width: preview && sourceImage
      ? `${100 * sourceImage.width * preview.metrics.appliedScale / viewportSize.width}%`
      : isQuarterTurn ? `${100 * imageRatio}%` : '100%',
    left: `${50 + 100 * (preview?.transform.offsetX ?? 0) / viewportSize.width}%`,
    top: `${50 + 100 * (preview?.transform.offsetY ?? 0) / viewportSize.height}%`,
    transform: `translate(-50%, -50%) rotate(${fullImageRotationDeg}deg)`,
  }

  const handleConfirm = () => {
    if (!sourceImage || imageLoadError || isFetchingRandom) return
    const confirmedTransform = transformRef.current
    const confirmedUseFullImage = useFullImageRef.current

    if (confirmedUseFullImage) {
      const fullImageTransform = {
        ...confirmedTransform,
        rotationDeg: fullImageRotationDeg,
      }
      if (fullImageRotationDeg === 0) {
        onCropConfirmed(image, {
          transform: fullImageTransform,
          useFullImage: true,
        })
        return
      }

      try {
        const rotated = exportFullImage(sourceImage, fullImageRotationDeg, {
          maxEdge: 1800,
          quality: 0.9,
          mimeType: 'image/jpeg',
        })
        onCropConfirmed(rotated, {
          transform: fullImageTransform,
          useFullImage: true,
        })
      } catch {
        onCropConfirmed(image, {
          transform: fullImageTransform,
          useFullImage: true,
        })
      }
      return
    }

    const bounded = clampCropTransform(
      sourceImage,
      viewportSize.width,
      viewportSize.height,
      confirmedTransform
    ).transform

    try {
      const cropped = exportCroppedImage(sourceImage, cropAspectRatio, bounded, viewportSize, {
        maxEdge: 1800,
        quality: 0.9,
        mimeType: 'image/jpeg',
      })
      onCropConfirmed(cropped, {
        transform: bounded,
        useFullImage: false,
      })
    } catch {
      onCropConfirmed(image, {
        transform: bounded,
        useFullImage: false,
      })
    }
  }

  const applyClampedTransform = (nextTransform: CropTransform): CropTransform => {
    if (!sourceImage) {
      return nextTransform
    }

    return clampCropTransform(
      sourceImage,
      viewportSize.width,
      viewportSize.height,
      nextTransform
    ).transform
  }

  const updateTransform = (updater: (prev: CropTransform) => CropTransform) => {
    setIsUsingOriginalCrop(false)
    const nextTransform = applyClampedTransform(updater(transformRef.current))
    transformRef.current = nextTransform
    setTransform(nextTransform)
  }

  const setCropMode = (nextUseFullImage: boolean) => {
    if (nextUseFullImage === useFullImageRef.current) return
    setIsUsingOriginalCrop(false)
    useFullImageRef.current = nextUseFullImage
    setUseFullImage(nextUseFullImage)
    if (!nextUseFullImage) {
      transformRef.current = applyClampedTransform(transformRef.current)
      setTransform(transformRef.current)
    }
    dragRef.current = null
    setIsDragging(false)
  }

  const handleToggleImageMode = () => {
    setCropMode(!useFullImage)
  }

  const handleResetCrop = () => {
    dragRef.current = null
    setIsDragging(false)
    setIsUsingOriginalCrop(false)
    const nextTransform = applyClampedTransform(createDefaultCropTransform())
    transformRef.current = nextTransform
    setTransform(nextTransform)
  }

  const handleUseReplayCrop = () => {
    if (!replayCropTransform) return

    dragRef.current = null
    setIsDragging(false)
    useFullImageRef.current = replayUseFullImageRef.current
    setUseFullImage(replayUseFullImageRef.current)
    const nextTransform = applyClampedTransform(replayCropTransform)
    transformRef.current = nextTransform
    setTransform(nextTransform)
    setIsUsingOriginalCrop(true)
  }

  const handleRecropReplayImage = () => {
    dragRef.current = null
    setIsDragging(false)
    useFullImageRef.current = false
    setUseFullImage(false)
    const nextTransform = applyClampedTransform(createDefaultCropTransform())
    transformRef.current = nextTransform
    setTransform(nextTransform)
    setIsUsingOriginalCrop(false)
  }

  const handleRotateCrop = (deltaDeg: number) => {
    updateTransform((prev) => ({
      ...prev,
      rotationDeg: prev.rotationDeg + deltaDeg,
    }))
  }

  const handleNudgeCrop = (deltaX: number, deltaY: number) => {
    updateTransform((prev) => ({
      ...prev,
      offsetX: prev.offsetX + deltaX,
      offsetY: prev.offsetY + deltaY,
    }))
  }

  const openContextWindow = useMemo(() => ((request: AppContextMenuRequest) => {
    if (shouldPreserveNativeContextMenu(request.target)) return

    request.preventDefault?.()
    setContextMenuPosition({ x: request.clientX, y: request.clientY })
  }), [])

  useEffect(() => {
    registerAppContextMenuHandler(openContextWindow)
    return () => registerAppContextMenuHandler(null)
  }, [openContextWindow, registerAppContextMenuHandler])

  const handleOpenContextWindow = (event: React.MouseEvent<HTMLDivElement>) => {
    openContextWindow({
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      preventDefault: () => event.preventDefault(),
    })
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (useFullImage || !event.isPrimary || !sourceImage || !frameRef.current) return
    if (event.pointerType === 'mouse' && event.button !== 0) return

    previewStageRef.current?.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
    }
    setIsDragging(true)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !frameRef.current) return
    if (dragRef.current.pointerId !== event.pointerId) return

    const rect = frameRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const scaleX = viewportSize.width / rect.width
    const scaleY = viewportSize.height / rect.height
    const deltaX = (event.clientX - dragRef.current.lastX) * scaleX
    const deltaY = (event.clientY - dragRef.current.lastY) * scaleY

    dragRef.current.lastX = event.clientX
    dragRef.current.lastY = event.clientY

    handleNudgeCrop(deltaX, deltaY)
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    dragRef.current = null
    setIsDragging(false)
  }

  const handleZoomChange = (nextZoom: number) => {
    updateTransform((prev) => ({
      ...prev,
      zoom: nextZoom,
    }))
  }

  const handleZoomPercentChange = (percentValue: number) => {
    const factor = Math.max(1, 1 + percentValue / 100)
    handleZoomChange(factor)
  }

  const handlePreviewKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      handleConfirm()
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      onBack()
      return
    }

    if (!sourceImage) {
      return
    }

    const moveStep = event.shiftKey ? KEYBOARD_MOVE_STEP_LARGE : KEYBOARD_MOVE_STEP
    const zoomStep = event.shiftKey ? KEYBOARD_ZOOM_STEP_LARGE : KEYBOARD_ZOOM_STEP

    switch (event.key) {
      case 'ArrowLeft':
        if (useFullImage) return
        event.preventDefault()
        handleNudgeCrop(-moveStep, 0)
        return
      case 'ArrowRight':
        if (useFullImage) return
        event.preventDefault()
        handleNudgeCrop(moveStep, 0)
        return
      case 'ArrowUp':
        if (useFullImage) return
        event.preventDefault()
        handleNudgeCrop(0, -moveStep)
        return
      case 'ArrowDown':
        if (useFullImage) return
        event.preventDefault()
        handleNudgeCrop(0, moveStep)
        return
      case '+':
      case '=':
        if (useFullImage) return
        event.preventDefault()
        handleZoomChange(transform.zoom + zoomStep)
        return
      case '-':
      case '_':
        if (useFullImage) return
        event.preventDefault()
        handleZoomChange(transform.zoom - zoomStep)
        return
      case 'PageUp':
        if (useFullImage) return
        event.preventDefault()
        handleZoomChange(transform.zoom + KEYBOARD_ZOOM_STEP_LARGE)
        return
      case 'PageDown':
        if (useFullImage) return
        event.preventDefault()
        handleZoomChange(transform.zoom - KEYBOARD_ZOOM_STEP_LARGE)
        return
      case 'q':
      case 'Q':
        event.preventDefault()
        handleRotateCrop(-90)
        return
      case 'e':
      case 'E':
        event.preventDefault()
        handleRotateCrop(90)
        return
      case 'r':
      case 'R':
        event.preventDefault()
        handleResetCrop()
        return
      default:
        return
    }
  }

  const handleFetchRandomWithCurrentQuery = () => {
    if (!onFetchNewRandomImage || isFetchingRandom) return

    if (trimmedRandomImageQuery) {
      onFetchNewRandomImage(trimmedRandomImageQuery)
      return
    }

    onFetchNewRandomImage()
  }

  const handleRandomSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleFetchRandomWithCurrentQuery()
  }

  const cropActions: ContextMenuItem[] = [
    {
      groupTitle: 'Aktionen',
    },
    {
      label: 'Spiel starten',
      icon: 'play',
      meta: `${config.rows}x${config.cols}`,
      onClick: handleConfirm,
      disabled: !sourceImage || Boolean(isFetchingRandom),
    },
    {
      groupTitle: 'Bild',
    },
    {
      label: useFullImage ? 'Ausschnitt bearbeiten' : 'Komplettes Bild verwenden',
      icon: useFullImage ? 'crop' : 'maximize',
      meta: 'Modus',
      onClick: handleToggleImageMode,
      disabled: !sourceImage,
    },
    {
      label: useFullImage ? 'Rotation resetten' : 'Ausschnitt resetten',
      icon: 'rotateCcw',
      meta: 'Zurücksetzen',
      onClick: handleResetCrop,
      disabled: !sourceImage,
    },
    ...(isRandomImage && onFetchNewRandomImage
      ? [
          { separator: true } satisfies ContextMenuItem,
          {
            label: 'Anderes Bild laden',
            icon: 'refreshCw',
            meta: isFetchingRandom ? 'Lädt ...' : 'Zufall',
            onClick: handleFetchRandomWithCurrentQuery,
            disabled: Boolean(isFetchingRandom),
          } satisfies ContextMenuItem,
        ]
      : []),
    {
      groupTitle: 'App',
    },
    {
      label: 'Zurück',
      icon: 'arrowLeft',
      meta: 'Upload',
      onClick: onBack,
    },
    {
      label: 'Zur Startseite',
      icon: 'home',
      meta: 'Start',
      onClick: onGoToStartScreen,
    },
    {
      label: 'Shortcuts und Bedienung',
      icon: 'command',
      meta: 'F1',
      onClick: onOpenHelp,
    },
  ]

  return (
    <div ref={screenRef} className="crop-screen" data-page-focus-root="true" onContextMenu={handleOpenContextWindow}>
      <StartScreenBrand onHome={onGoToStartScreen} />
      <AnimatedStaggerGroup className="crop-container" level="medium">
        <AnimatedReveal as="header" className="crop-header" level="medium">
          <h2>Puzzle vorbereiten</h2>
          <div className="crop-mode" role="group" aria-label="Bildmodus" onKeyDown={handleDirectionalFocusNavigation}>
            <AnimatedButton
              aria-pressed={!useFullImage}
              onClick={() => setCropMode(false)}
              disabled={!sourceImage}
              data-app-tooltip="Ausschnitt frei positionieren."
            >
              <CropScreenIcon name="crop" /> Ausschnitt
            </AnimatedButton>
            <AnimatedButton
              aria-pressed={useFullImage}
              onClick={() => setCropMode(true)}
              disabled={!sourceImage}
              data-app-tooltip="Komplettes Bild verwenden."
            >
              <CropScreenIcon name="image" /> Komplettes Bild
            </AnimatedButton>
          </div>
        </AnimatedReveal>
        <ErrorToast message={randomImageError || null} />

        {hasReplayCrop && (
          <AnimatedReveal className="crop-replay-banner" level="medium">
            <div className="crop-replay-banner-content">
              <span className="crop-replay-banner-icon-shell" aria-hidden="true">
                <CropScreenIcon name="refreshCw" className="crop-replay-banner-icon" />
              </span>
              <span className="crop-replay-banner-text">Replay</span>
            </div>
            <div className="crop-replay-banner-actions">
              <button
                type="button"
                aria-pressed={isUsingOriginalCrop}
                className={`crop-replay-banner-button${isUsingOriginalCrop ? ' is-active' : ''}`}
                onClick={handleUseReplayCrop}
                disabled={!sourceImage}
                data-app-tooltip="Originalen Zuschnitt dieses Galerie-Laufs wiederverwenden."
                data-app-tooltip-align="start"
              >
                Original
              </button>
              <button
                type="button"
                aria-pressed={!isUsingOriginalCrop}
                className={`crop-replay-banner-button${!isUsingOriginalCrop ? ' is-active' : ''}`}
                onClick={handleRecropReplayImage}
                disabled={!sourceImage}
                data-app-tooltip="Motiv neu zuschneiden und Schwierigkeit frei anpassen."
                data-app-tooltip-align="end"
              >
                Neu
              </button>
            </div>
          </AnimatedReveal>
        )}

        <AnimatedReveal className="crop-preview-wrapper" level="medium">
          {sourceImage ? (
            <div
              ref={previewStageRef}
              className={`crop-preview-stage${useFullImage ? ' is-full-image' : ' is-croppable'}${isDragging ? ' is-dragging' : ''}`}
              onWheel={(event) => {
                if (!useFullImage && !event.ctrlKey && !event.metaKey && event.deltaY !== 0) {
                  handleZoomChange(transformRef.current.zoom - Math.sign(event.deltaY) * KEYBOARD_ZOOM_STEP)
                }
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
              tabIndex={0}
              data-tab-actionable="true"
              role="group"
              aria-describedby="crop-hint"
              aria-label={
                useFullImage
                  ? 'Bildvorschau. B fokussiert diese Vorschau, Enter startet das Spiel, Escape geht zurück.'
                  : 'Bildzuschnitt. B fokussiert diese Vorschau, Pfeiltasten verschieben den Ausschnitt, Plus und Minus zoomen, Q und E drehen, R setzt zurück, Enter startet das Spiel.'
              }
              onKeyDown={handlePreviewKeyDown}
            >
              <img className="crop-backdrop" src={image} alt="" draggable={false} />
              <div
                ref={frameRef}
                className="crop-frame"
                style={{
                  '--frame-ratio': frameRatio,
                  '--crop-grid-rows': config.rows,
                  '--crop-grid-cols': config.cols,
                } as CSSProperties}
              >
                <img src={image} alt={useFullImage ? 'Volles Bild' : ''} draggable={false} style={photoStyle} />
                <div className="crop-tile-preview-grid" aria-hidden="true">
                  {Array.from({ length: previewTileCount }, (_, index) => <span key={index} />)}
                </div>
                {!useFullImage && (
                  <div className="crop-frame-handles" aria-hidden="true">
                    <span /><span /><span /><span />
                  </div>
                )}
              </div>
            </div>
          ) : imageLoadError ? (
            <div className="crop-load-error">
              <CropScreenIcon name="alertTriangle" />
              <strong>Das Bild konnte nicht geladen werden.</strong>
              <p>Bitte gehe zurück und wähle ein anderes Bild.</p>
              <AnimatedButton
                onClick={onBack}
                className="secondary"
                data-app-tooltip="Zur Bildauswahl zurückkehren."
                data-app-tooltip-position="top"
                reveal
                revealLevel="subtle"
              >
                Zurück
              </AnimatedButton>
            </div>
          ) : (
            <AsyncStatusPanel
              className="crop-loading"
              title="Bild wird geladen"
              detail="Das Motiv wird dekodiert und für den Zuschnitt vorbereitet."
            />
          )}
        </AnimatedReveal>

        {sourceImage && (
          <AnimatedReveal className="crop-image-toolbar" level="medium">
            <div className="crop-hint" id="crop-hint">
              {useFullImage ? <CropScreenIcon name="image" /> : <Hand aria-hidden="true" />}
              <span>{useFullImage ? 'Komplettes Bild' : 'Zum Verschieben ziehen'}</span>
              <span className="visually-hidden">
                B fokussiert die Vorschau. Q/E dreht, R setzt zurück und Enter startet das Spiel.
              </span>
            </div>
            {!useFullImage && (
              <label
                htmlFor="crop-zoom"
                className="crop-toolbar-zoom"
                data-app-tooltip={`Zoom im Zuschnitt: ${zoomPercent > 0 ? `+${zoomPercent}` : zoomPercent}%.`}
                data-app-tooltip-position="top"
              >
                <span className="crop-toolbar-label">
                  <CropScreenIcon name="zoomIn" className="crop-toolbar-icon" />
                  <span>{zoomPercent > 0 ? `+${zoomPercent}%` : `${zoomPercent}%`}</span>
                </span>
                <input
                  id="crop-zoom"
                  type="range"
                  aria-label="Zoom"
                  aria-valuetext={`${zoomPercent} Prozent`}
                  min={0}
                  max={300}
                  step={1}
                  value={zoomPercent}
                  onChange={(event) => handleZoomPercentChange(Number(event.target.value))}
                  disabled={!sourceImage}
                />
              </label>
            )}
            <div className="crop-toolbar-rotate" onKeyDown={handleDirectionalFocusNavigation}>
              <AnimatedButton
                className="crop-toolbar-btn"
                onClick={() => handleRotateCrop(-90)}
                disabled={!sourceImage}
                data-app-tooltip="Bild oder Ausschnitt um 90 Grad gegen den Uhrzeigersinn drehen."
                data-app-tooltip-position="top"
                reveal
                revealLevel="subtle"
              >
                <CropScreenIcon name="rotateCcw" className="crop-toolbar-icon" />
                <span>-90°</span>
              </AnimatedButton>
              <AnimatedButton
                className="crop-toolbar-btn"
                onClick={() => handleRotateCrop(90)}
                disabled={!sourceImage}
                data-app-tooltip="Bild oder Ausschnitt um 90 Grad im Uhrzeigersinn drehen."
                data-app-tooltip-position="top"
                reveal
                revealLevel="subtle"
              >
                <CropScreenIcon name="rotateCw" className="crop-toolbar-icon" />
                <span>+90°</span>
              </AnimatedButton>
              <AnimatedButton
                className="crop-toolbar-btn"
                onClick={handleResetCrop}
                aria-label="Zurücksetzen"
                disabled={!sourceImage}
                data-app-tooltip="Zoom, Position und Rotation auf den Ausgangszustand setzen."
                data-app-tooltip-position="top"
                reveal
                revealLevel="subtle"
              >
                <CropScreenIcon name="refreshCw" className="crop-toolbar-icon" />
                <span>Zurücksetzen</span>
              </AnimatedButton>
            </div>
          </AnimatedReveal>
        )}

        {isRandomImage && (
          <AnimatedReveal className="crop-online" level="subtle">
            {randomImageSource?.label && (
              <p className="crop-random-source">
                Quelle: {randomImageSource.url ? (
                  <a href={randomImageSource.url} target="_blank" rel="noreferrer" data-tab-actionable="true">
                    {randomImageSource.label}
                  </a>
                ) : randomImageSource.label}
              </p>
            )}
            {onFetchNewRandomImage && (
              <div className="crop-random-refresh-group">
                <AnimatedButton
                  onClick={handleFetchRandomWithCurrentQuery}
                  className="random-refresh-btn"
                  busy={Boolean(isFetchingRandom)}
                  busyLabel="Suche anderes Bild ..."
                  data-app-tooltip="Neues Online-Motiv mit den aktuellen Suchbegriffen laden."
                  data-app-tooltip-align="start"
                  reveal
                  revealLevel="subtle"
                >
                  <span className="crop-inline-button-content">
                    <CropScreenIcon name="refreshCw" className="crop-inline-button-icon" />
                    <span>Anderes Bild laden</span>
                  </span>
                </AnimatedButton>
                <form className="crop-random-search" onSubmit={handleRandomSearchSubmit}>
                  <label
                    className="crop-random-search-label"
                    htmlFor="crop-random-query-input"
                    data-app-tooltip="Suchbegriffe für das nächste Online-Motiv."
                    data-app-tooltip-position="top"
                  >
                    Suchbegriffe
                  </label>
                  <span className="crop-random-search-row">
                    <span className="crop-random-search-field">
                      <input
                        id="crop-random-query-input"
                        className="crop-random-search-input"
                        type="search"
                        value={randomImageQuery}
                        onChange={(event) => onRandomImageQueryChange?.(event.target.value)}
                        placeholder="Leer = echter Zufall"
                        disabled={Boolean(isFetchingRandom)}
                        data-app-tooltip="Suchbegriffe für das nächste Online-Motiv."
                        data-app-tooltip-position="top"
                      />
                      <button
                        type="button"
                        className="crop-random-search-clear"
                        aria-label="Suchbegriffe löschen"
                        onClick={() => onRandomImageQueryChange?.('')}
                        disabled={!trimmedRandomImageQuery || Boolean(isFetchingRandom)}
                        data-app-tooltip="Suchbegriffe löschen."
                        data-app-tooltip-position="top"
                      >
                        <CropScreenIcon name="x" className="crop-random-search-icon" />
                      </button>
                    </span>
                    <button
                      type="submit"
                      className="crop-random-search-submit"
                      aria-label="Anderes Bild mit diesen Suchbegriffen laden"
                      disabled={Boolean(isFetchingRandom)}
                      data-app-tooltip="Neues Bild zu diesen Suchbegriffen suchen."
                      data-app-tooltip-position="top"
                    >
                      <CropScreenIcon name="search" className="crop-random-search-icon" />
                    </button>
                  </span>
                </form>
              </div>
            )}
          </AnimatedReveal>
        )}

        <AnimatedReveal className="crop-footer" level="subtle">
          <div
            className="crop-difficulty-grid"
            role="radiogroup"
            aria-label="Schwierigkeitsgrad"
            onKeyDown={handleDirectionalFocusNavigation}
          >
            {DIFFICULTY_OPTIONS.map((option) => {
              const selected = option.rows === config.rows && option.cols === config.cols
              const detail = `${option.tileCount - 1} bewegliche Teile und ein Leerfeld`
              return (
                <button
                  key={option.key}
                  ref={selected ? activeDifficultyButtonRef : undefined}
                  type="button"
                  className="crop-difficulty-card"
                  role="radio"
                  aria-checked={selected}
                  aria-description={detail}
                  data-page-primary-focus={selected || undefined}
                  onClick={() => onConfigChange(option.rows, option.cols)}
                  data-app-tooltip={detail}
                  data-app-tooltip-position="top"
                >
                  {selected && <Check aria-hidden="true" />}
                  <span
                    className="crop-mini-grid"
                    style={{ '--columns': option.cols } as CSSProperties}
                    aria-hidden="true"
                  >
                    {Array.from({ length: option.tileCount }, (_, index) => <span key={index} />)}
                  </span>
                  <strong>{option.rows} × {option.cols}</strong>
                  <span>{option.label}</span>
                </button>
              )
            })}
          </div>
          <div className="crop-actions" onKeyDown={handleDirectionalFocusNavigation}>
            <AnimatedButton
              onClick={onBack}
              className="crop-back"
              data-app-tooltip="Zur Bildauswahl zurückkehren."
              data-app-tooltip-position="top"
              reveal
              revealLevel="subtle"
            >
              Zurück
            </AnimatedButton>
            <button type="button" disabled={!sourceImage || isFetchingRandom} onClick={async ()=>{
              if(!sourceImage)return
              try {
                const src=useFullImage ? exportFullImage(sourceImage,fullImageRotationDeg) : exportCroppedImage(sourceImage,cropAspectRatio,preview?.transform ?? transform,viewportSize)
                window.alert(await inspectTiles(src,config))
              } catch {window.alert('Kacheln konnten nicht geprüft werden. Du kannst trotzdem starten.')}
            }} aria-label="Kacheln prüfen" data-app-tooltip="Kacheln auf Ähnlichkeit und Konturen prüfen">Prüfen</button>
            <AnimatedButton
              className="crop-play"
              onClick={handleConfirm}
              disabled={!sourceImage || imageLoadError || isFetchingRandom}
              data-app-tooltip="Aktuellen Zuschnitt übernehmen und Puzzle starten."
              data-app-tooltip-position="top"
              reveal
              revealLevel="subtle"
            >
              <span className="crop-inline-button-content">
                <CropScreenIcon name="play" className="crop-inline-button-icon" />
                <span>Spiel starten</span>
              </span>
            </AnimatedButton>
          </div>
        </AnimatedReveal>
      </AnimatedStaggerGroup>

      <AnimatePresence initial={false}>
        {contextMenuPosition && (
          <CompactContextMenu
            position={contextMenuPosition}
            items={cropActions}
            onClose={() => setContextMenuPosition(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
