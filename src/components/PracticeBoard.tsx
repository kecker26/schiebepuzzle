import { useState } from 'react'
import type { PuzzleConfig } from '../types'

export function BoardFrame({ board, config, image, original }: { original?:string; board: number[]; config: PuzzleConfig; image: string }) {
  return <div className="board-frame" aria-label="Gespeichertes Brett" style={{ gridTemplateColumns: 'repeat(' + config.cols + ',1fr)' }}>
    {board.map(n => <i key={n} style={n === board.length - 1 ? undefined : {
      backgroundImage: (original ? 'url("' + original + '"),' : '') + 'url("' + image + '")', backgroundSize: config.cols * 100 + '% ' + config.rows * 100 + '%',
      backgroundPosition: n % config.cols * 100 / (config.cols - 1) + '% ' + Math.floor(n / config.cols) * 100 / (config.rows - 1) + '%',
    }} />)}
  </div>
}

export default function PracticeBoard({ initial = [0,1,2,8,3,5,6,4,7], cols = 3 }: { initial?: number[]; cols?: number }) {
  const [board, setBoard] = useState(initial)
  const [checkpoint, setCheckpoint] = useState(initial)
  const empty = board.indexOf(board.length - 1)
  const solved = board.every((v,i) => v === i)
  const [steps, setSteps] = useState(0)
  return <>
    <p role="status">{solved ? 'Geschafft! Alle Kacheln sind am Ziel.' : steps === 0 ? '1 · Finde das Leerfeld. Tippe auf eine angrenzende Zahl.' :
      steps === 1 ? '2 · Bringe die Zahlen in aufsteigende Reihenfolge. Das Leerfeld gehört nach rechts unten.' :
      '3 · Merke dir eine Stelle und probiere verschiedene Zugfolgen. Im Medaillenlauf zählt eine Spielhilfe als Übung.'}</p>
    <div className="practice-grid" style={{ gridTemplateColumns: 'repeat(' + cols + ',1fr)' }}>
      {board.map((v,i) => <button key={v} type="button" disabled={Math.abs(i % cols - empty % cols) + Math.abs(Math.floor(i/cols)-Math.floor(empty/cols)) !== 1}
        onClick={() => {
          const next = [...board]
          next[empty] = v
          next[i] = board.length - 1
          setBoard(next)
          setSteps(steps + 1)
        }}>{empty === i ? '' : v + 1}</button>)}
    </div>
    <div className="player-row"><button onClick={() => setCheckpoint(board)}>Stelle merken</button>
      <button onClick={() => setBoard(checkpoint)}>Zur Stelle</button>
      <button onClick={() => { setBoard(initial); setSteps(0) }}>Neu beginnen</button></div>
    {cols === 3 && board.length === 9 && <div className="player-row">
      {Object.entries({'Letzte Reihe':[0,1,2,3,4,5,8,6,7], 'Spalten':[0,4,1,3,7,2,6,8,5], Endspiel:[0,1,2,3,8,4,6,7,5]}).map(([name,next])=>
        <button key={name} onClick={()=>{setBoard(next);setCheckpoint(next);setSteps(2)}}>{name}</button>)}
    </div>}
    <p>Freies Training mit Sollnummern · Ohne Zeitdruck, Statistik oder Medaillen.</p>
  </>
}
