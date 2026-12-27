import { useEffect, useRef, useState } from 'react'
import { loadPreference, playerKey, preference } from '../app/playerProfile'
import type { PuzzleRunMetrics, PuzzleState, SolvedGalleryEntry } from '../types'
import PracticeBoard from './PracticeBoard'

export type Frame = [number, number[], string]
export function useRecording(state: PuzzleState | null, metrics: PuzzleRunMetrics, time: number) {
  const frames = useRef<Frame[]>([])
  const previous = useRef(metrics)
  useEffect(() => {
    if (!state || !loadPreference('recordMoves',false)) return
    const before = previous.current
    previous.current = metrics
    const names = {undoCount:'Rücknahme',redoCount:'Wiederholung',hintCount:'Hinweis',suggestedMoveCount:'Auto-Zug',ghostUsageCount:'Geisterbild',heatmapUsageCount:'Heatmap'}
    const events = (Object.keys(names) as (keyof typeof names)[]).filter(k => (metrics[k] ?? 0) > (before[k] ?? 0)).map(k => names[k])
    const last = frames.current[frames.current.length-1]
    if (!last || events.length || last[1].some((v,i) => state.board[i] !== v)) {
      frames.current.push([time, [...state.board],events.join(', ') || (last ? 'Zug' : 'Start der Aufzeichnung')])
    }
  }, [metrics,state,time])
  return frames
}
export function storeRecording(id:string, frames:Frame[]) {
  try { preference('film-' + id,frames) } catch { console.warn('Kein Platz für die Zugfolge') }
}

export function Recordings({ entries }: { entries:SolvedGalleryEntry[] }) {
  const [id,select] = useState('')
  const [position,setPosition] = useState(0)
  const [playing,play] = useState(false)
  const [frames,setFrames] = useState<Frame[]>([])
  const available = entries.filter(e => localStorage.getItem(playerKey('film-'+e.id)))
  const entry = available.find(e=>e.id===id)
  const frame = frames[position]
  useEffect(() => {
    if (!playing || position >= frames.length-1) return
    const timer = window.setTimeout(()=>setPosition(p=>p+1),650)
    return () => clearTimeout(timer)
  },[playing,position,frames])
  if (!available.length) return null
  return <details className="recording" onToggle={e=>{ if (!e.currentTarget.open) play(false) }}>
    <summary>Eigene Zugfolgen ({available.length})</summary>
    <select aria-label="Aufzeichnung" value={id} onChange={e=>{
      play(false); setPosition(0); select(e.target.value); setFrames(loadPreference('film-'+e.target.value,[]))
    }}><option value="">Lauf auswählen</option>{available.map(e=><option key={e.id} value={e.id}>{new Date(e.completedAt).toLocaleString('de-DE')} · {e.config.cols}×{e.config.rows}</option>)}</select>
    {entry && frame && <>
      <p>{position+1} / {frames.length} · {frame[0]} Sek. · {frame[2]}</p>
      <input type="range" min={0} max={frames.length-1} aria-label="Zugfolge" value={position} onChange={e=>{play(false);setPosition(Number(e.target.value))}} />
      <div className="player-row">
        <button disabled={!position} onClick={()=>{play(false);setPosition(position-1)}}>Zurück</button>
        <button onClick={()=>{if(position===frames.length-1){setPosition(0); play(true)}else play(!playing)}}>{position===frames.length-1?'Von vorn':playing?'Pause':'Abspielen'}</button>
        <button disabled={position===frames.length-1} onClick={()=>{play(false);setPosition(position+1)}}>Weiter</button>
        <button onClick={()=>{if(confirm('Diese Aufzeichnung entfernen?')){localStorage.removeItem(playerKey('film-'+id)); select(''); play(false)}}}>Löschen</button>
      </div>
      <PracticeBoard key={id+position} initial={frame[1]} cols={entry.config.cols} />
    </>}
  </details>
}
