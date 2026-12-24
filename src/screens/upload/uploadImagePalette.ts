import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { getRadianceStrength, useOptionalTheme } from '../../contexts/ThemeContext.tsx'
import { extractLocalImageThemePalette } from '../../services/ImageThemeService.ts'
import type { ImageThemePalette } from '../../types/index'

export type UploadImagePaletteStyle = CSSProperties & Record<`--${string}`, string>

export function createUploadImagePaletteStyle(
  palette: ImageThemePalette | null
): UploadImagePaletteStyle | undefined {
  if (!palette) return undefined

  return {
    '--theme-radiance-strength': getRadianceStrength(palette),
    '--motif-color': palette.accentSolid,
    '--motif-primary': palette.primaryColor,
    '--motif-glow': palette.glow,
    '--image-accent-solid': palette.accentSolid,
    '--image-accent-soft': palette.accentSoft,
    '--image-accent-strong': palette.accentStrong,
    '--image-glow': palette.glow,
    '--image-radiance': `color-mix(in srgb, ${palette.glow} 76%, ${palette.primaryColor})`,
    '--image-radiance-soft': `color-mix(in srgb, ${palette.glow} 42%, transparent)`,
    '--image-radiance-ring': `color-mix(in srgb, ${palette.primaryColor} 72%, #ffffff)`,
    '--image-radiance-border': `color-mix(in srgb, ${palette.glow} 48%, var(--card-border))`,
    '--image-radiance-shadow': `color-mix(in srgb, ${palette.primaryShadowHover} 78%, ${palette.glow})`,
    '--focus-ring': `0 0 0 4px color-mix(in srgb, ${palette.primaryColor} 32%, transparent), 0 0 0 1px color-mix(in srgb, ${palette.primaryColor} 72%, #ffffff)`,
    '--primary-color': palette.primaryColor,
    '--primary-hover': palette.primaryHover,
    '--primary-shadow': palette.primaryShadow,
    '--primary-shadow-hover': palette.primaryShadowHover,
  }
}

export function useUploadImagePalette({
  paletteSource,
  storedPalette,
}: {
  paletteSource: string | null | undefined
  storedPalette: ImageThemePalette | null | undefined
}) {
  const theme = useOptionalTheme()
  const emotionThemeEnabled = theme?.emotionThemeEnabled ?? true
  const [fallback, setFallback] = useState<{ source: string; palette: ImageThemePalette } | null>(null)

  useEffect(() => {
    if (!emotionThemeEnabled || storedPalette || !paletteSource) {
      setFallback(null)
      return
    }

    let isCancelled = false

    extractLocalImageThemePalette(paletteSource).then((palette) => {
      if (!isCancelled) {
        setFallback(palette ? { source: paletteSource, palette } : null)
      }
    })

    return () => {
      isCancelled = true
    }
  }, [emotionThemeEnabled, paletteSource, storedPalette])

  const rawPalette = storedPalette ?? (fallback && fallback.source === paletteSource ? fallback.palette : null)
  const activePalette = theme ? theme.resolveImagePalette(rawPalette) : rawPalette
  const paletteStyle = useMemo(() => createUploadImagePaletteStyle(activePalette), [activePalette])

  return { activePalette, paletteStyle }
}
