import { playedImage,previewSources } from '../../services/motifPreview'
import { useEffect,useState } from 'react'
import { ImageOff } from 'lucide-react'
import type { PuzzleCompletionRecord } from '../../types'
import type { RunIndex } from './runChartData'

interface Props {
  run: PuzzleCompletionRecord
  gallery: RunIndex
  alt?: string
  thumbnail?: boolean
}

export default function StatsMotif({ run, gallery, alt = 'Puzzle-Motiv', thumbnail }: Props) {
  const entry = gallery.get(run.id)
  const [failed, setFailed] = useState<string[]>([])
  const [crop,setCrop] = useState<{entry:typeof entry; src:string}>()
  useEffect(()=>{
    if(thumbnail || !entry?.sourceImage || !entry.cropTransform || (entry.useFullImage && !entry.cropTransform.rotationDeg)) return
    let current=true
    void playedImage(entry).then(src=>{if(current)setCrop({entry,src})}).catch(()=>undefined)
    return ()=>{current=false}
  },[entry,thumbnail])
  const sources = previewSources(entry,run.previewImage,thumbnail)
  if(crop && crop.entry===entry && !thumbnail) sources.unshift(crop.src)
  const src = sources.find(image => image && !failed.includes(image))
  return src ? <img alt={alt} loading="lazy" decoding="async" src={src}
    onError={() => setFailed(previous => [...previous, src])} />
    : <ImageOff aria-label="Keine Motivvorschau" />
}
