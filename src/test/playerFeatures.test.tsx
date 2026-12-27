import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { nextInRound } from '../components/Goals'
import { Recordings, storeRecording } from '../components/Recording'
import PracticeBoard from '../components/PracticeBoard'
import { aiAllowed, preference } from '../app/playerProfile'
import { buildHistoryCsv } from '../screens/upload/historyCsv'
import { requestJson } from '../services/api/apiClient'
import { previewSources } from '../services/motifPreview'
import type { SolvedGalleryEntry } from '../types'

const item: SolvedGalleryEntry = {
  id:'a',config:{cols:3,rows:3},completedAt:'2026-01-01T00:00:00Z',
  previewImage:'preview',sourceImage:'original',moves:3,actionMoves:5,time:11,
  assistanceMode:'clean',hasDetailedProfile:true,
  replaySetup:{version:1,startBoard:[0,1,2,3,4,5,6,8,7],emptyIndex:7,shuffleMoves:[]},
}
afterEach(()=>{localStorage.clear();vi.unstubAllGlobals()})

it('advances rounds only for later wins of the same motif, crop, level and start',()=>{
  const round={ids:['missing','a','b'],since:Date.parse(item.completedAt),name:'Test'}
  const second={...item,id:'b',sourceImage:'second'}
  const win={...item,id:'c',completedAt:'2026-01-02T00:00:00Z'}
  expect(nextInRound(round,[item,second,{...win,useFullImage:true}])?.index).toBe(1)
  expect(nextInRound(round,[item,second,{...win,replaySetup:undefined}])?.index).toBe(1)
  expect(nextInRound(round,[item,second,win])?.target.id).toBe('b')
})

it('keeps assistance settings separate and blocks photo requests before fetch',async()=>{
  vi.stubGlobal('fetch',vi.fn())
  preference('ai-titles',false)
  expect(aiAllowed('tags')).toBe(true)
  await expect(requestJson('/api/saves/a/title')).rejects.toThrow()
  preference('localOnly',true)
  for(const path of ['/api/gallery/win-effect-tags','/api/gallery/a/analyze']) await expect(requestJson(path)).rejects.toThrow()
  expect(fetch).not.toHaveBeenCalled()
})

it('chooses the original before the gallery and history previews',()=>{
  expect(previewSources(item,'tiny')).toEqual(['original','preview','tiny'])
  expect(previewSources(item,'tiny',true)[0]).toBe('preview')
})

it('distinguishes extra actions, undo and redo in CSV',()=>{
  const csv=buildHistoryCsv([{...item,undoCount:1,redoCount:0,hintCount:0,suggestedMoveCount:0}])
  expect(csv).toContain('Zusatzaktionen;Rücknahmen;Wiederholungen')
  expect(csv).toContain(';3;5;2;1;0;')
})

it('restores a practice checkpoint after solving',()=>{
  render(<PracticeBoard initial={item.replaySetup!.startBoard}/>)
  fireEvent.click(screen.getByText('Stelle merken'))
  fireEvent.click(screen.getByText('8'))
  expect(screen.getByRole('status').textContent).toContain('Geschafft')
  fireEvent.click(screen.getByText('Zur Stelle'))
  expect(screen.getByRole('status').textContent).not.toContain('Geschafft')
})

it('steps through a recording and returns to a help event',()=>{
  storeRecording(item.id,[[1,item.replaySetup!.startBoard,'Hinweis'],[3,[0,1,2,3,4,5,6,7,8],'Zug']])
  render(<Recordings entries={[item]}/>)
  fireEvent.change(screen.getByLabelText('Aufzeichnung'),{target:{value:'a'}})
  fireEvent.click(screen.getByText('Weiter'))
  expect(screen.getByText(/2 \/ 2/)).toBeTruthy()
  fireEvent.click(screen.getByText('Zurück'))
  expect(screen.getByText(/1 Sek. · Hinweis/)).toBeTruthy()
})
