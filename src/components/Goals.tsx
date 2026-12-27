import { Target } from 'lucide-react'
import {createCropKey} from '../utils/puzzleEstimates'
import { useEffect, useState } from 'react'
import type { ImageCollection, PuzzleCompletionRecord, SolvedGalleryEntry as Entry } from '../types'
import { loadPreference, preference } from '../app/playerProfile'
import AnimatedDialog from '../motion/AnimatedDialog'
import { getGalleryMotifKey as motif } from '../screens/upload/UploadGalleryDisplayUtils'
import { usedAssistance } from '../screens/upload/historyFilters'
import type { GalleryReplayRequestHandler } from '../screens/upload/galleryReplayRequest'

type Round = {ids:string[]; since:number; name:string}
const crop = (e:Entry)=>createCropKey({...e,cropTransform:e.cropTransform??{zoom:1,offsetX:0,offsetY:0,rotationDeg:0}})
const level = (e:Entry)=>e.config.rows+'×'+e.config.cols
export function nextInRound(round:Round, entries:Entry[]) {
  const wins = entries.filter(e=>Date.parse(e.completedAt)>round.since).sort((a,b)=>a.completedAt.localeCompare(b.completedAt))
  let since = round.since
  for (const [index,id] of round.ids.entries()) {
    const target = entries.find(e=>e.id===id)
    if (!target?.replaySetup) continue
    const win = wins.find(e=>Date.parse(e.completedAt)>since && motif(e)===motif(target) && level(e)===level(target)
      && crop(e)===crop(target) && (e.cropTransform?.rotationDeg??0)===(target.cropTransform?.rotationDeg??0)
      && String(e.replaySetup?.startBoard)===String(target.replaySetup?.startBoard))
    if (!win) return {target,index}
    since = Date.parse(win.completedAt)
  }
}
export default function Goals({ entries,collections,history,replay }:{
  entries:Entry[]; collections:ImageCollection[]; history:PuzzleCompletionRecord[]; replay:GalleryReplayRequestHandler
}) {
  const [open,show]=useState(false)
  const [source,choose]=useState('')
  const [size,resize]=useState('')
  const [tag,setTag]=useState('')
  const [rules,setRules]=useState(()=>loadPreference<string[]>('smart',[]))
  const [round,setRound]=useState(()=>loadPreference<Round|null>('round',null))
  const [goal,update]=useState(()=>loadPreference('weekly',{count:0,size:4}))
  const today=new Date()
  const day=today.toLocaleDateString('de-DE')
  const seed=today.getDate()+today.getMonth()*31
  const monday=new Date(today)
  monday.setDate(today.getDate()-(today.getDay()+6)%7)
  monday.setHours(0,0,0,0)
  const end=new Date(monday)
  end.setDate(monday.getDate()+7)
  const count=history.filter(e=>Date.parse(e.completedAt)>=+monday && Date.parse(e.completedAt)<+end && e.config.rows===goal.size && e.hasDetailedProfile && !usedAssistance(e)).length
  function saveGoal(value:typeof goal){update(value);preference('weekly',value)}
  useEffect(()=>{
    if (!open || loadPreference('daily',{day:''}).day===day) return
    const valid=entries.filter(e=>e.replaySetup && (e.sourceImage||e.previewImage))
    if (valid.length) preference('daily',{day,id:valid[seed%valid.length].id})
  },[day,open,entries,seed])
  function content(){
    const valid=entries.filter(e=>e.replaySetup && (e.sourceImage||e.previewImage))
    const saved=loadPreference('daily',{day:'',id:''})
    const daily=saved.day===day ? valid.find(e=>e.id===saved.id) : valid[seed%valid.length]
    const rule=source.startsWith('rule:')?source.slice(5):''
    const gold=new Set(entries.filter(e=>e.challengeMedal==='gold'||e.challengeMedal==='diamond').map(motif))
    const collection=collections.find(c=>c.id===source)
    const keys=new Set(rule ? entries.filter(e=>!gold.has(motif(e))&&e.tags?.some(t=>t.label.toLocaleLowerCase()===rule)).map(motif)
      : collection ? collection.imageIds.map(id=>entries.find(e=>e.id===id)).filter((e):e is Entry=>!!e).map(motif) : valid.map(motif))
    const candidates=valid.filter(e=>keys.has(motif(e)))
    const sizes=Array.from(new Set(candidates.map(level)))
    const raster=sizes.includes(size)?size:sizes[0]
    const pool=new Map(candidates.filter(e=>level(e)===raster).map(e=>[motif(e),e]))
    const list=Array.from(keys).flatMap(k=>pool.get(k)??[])
    const next=round&&nextInRound(round,valid)
    function start(entry:Entry){show(false);void replay(entry,'run')}
    function begin(random:boolean){
      if(round && next && !confirm('Laufende Runde ersetzen?'))return
      const ids=list.map(e=>e.id)
      if(random){
        for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
        ids.splice(5)
      }
      const value={ids,since:Date.now(),name:(collection?.name||rule||'Galerie')+' · '+raster}
      preference('round',value);setRound(value)
      start(list.find(e=>e.id===ids[0])!)
    }
    return <>
      <div className="player-row"><h2 id="goals-title">Meine Ziele</h2><button onClick={()=>show(false)}>Schließen</button></div>
      <h3>Tagespuzzle · {day}</h3>
      {daily?<div className="player-row">{daily.previewImage&&<img width="92" src={daily.previewImage} alt="Tagesmotiv"/>}
        <button onClick={()=>{preference('daily',{day,id:daily.id});start(daily)}}>{level(daily)} spielen</button></div>:<p>Kein wiederholbares Brett verfügbar. Löse zuerst ein Puzzle.</p>}
      <h3>Wochenziel · Montag bis Sonntag</h3>
      <div className="player-row">
        <select aria-label="Wochenziel" value={goal.count} onChange={e=>saveGoal({...goal,count:+e.target.value})}>{[0,1,3,5,7,10].map(n=><option key={n} value={n}>{n?n+' ohne Hilfen':'Aus'}</option>)}</select>
        <select aria-label="Wochenraster" value={goal.size} onChange={e=>saveGoal({...goal,size:+e.target.value})}>{[3,4,5,6].map(n=><option key={n} value={n}>{n}×{n}</option>)}</select>
        {!!goal.count&&<span>{count} von {goal.count} geschafft</span>}
      </div>
      <h3>Sammlungsrunde</h3>
      {round&&<div className="player-row">{round.name}{next?<button onClick={()=>start(next.target)}>Weiter · {next.index+1} von {round.ids.length}</button>:' · Runde beendet'}</div>}
      <p>Nur gespeicherte Startbretter im gewählten Raster. Gelöschte Vorlagen werden übersprungen.</p>
      <div className="player-row">
        <select aria-label="Sammlung" value={source} onChange={e=>choose(e.target.value)}><option value="">Gesamte Galerie</option>
          {collections.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
          {rules.map(r=><option key={r} value={'rule:'+r}>{r} · noch kein Gold</option>)}
        </select>
        <select aria-label="Rundenraster" value={raster||''} onChange={e=>resize(e.target.value)}>{sizes.map(s=><option key={s}>{s}</option>)}</select>
        {rule&&<button onClick={()=>{const rest=rules.filter(r=>r!==rule);setRules(rest);preference('smart',rest);choose('')}}>Regel entfernen</button>}
      </div>
      <div className="player-row"><button disabled={list.length<5} onClick={()=>begin(true)}>Fünf zufällige Motive</button>
        <button disabled={!list.length} onClick={()=>begin(false)}>Alle der Reihe nach ({list.length})</button></div>
      <h3>Automatische Sammlung</h3>
      <div className="player-row"><input aria-label="Tag" placeholder="Tag, z. B. Natur" value={tag} onChange={e=>setTag(e.target.value)}/> ohne Gold oder Diamant
        <button disabled={!tag.trim()} onClick={()=>{
          const name=tag.trim().toLocaleLowerCase()
          const next=[...new Set([...rules,name])]
          preference('smart',next);setRules(next);choose('rule:'+name);setTag('')
        }}>Regel speichern</button></div>
    </>
  }
  return <><button className="start-screen-button player-settings" onClick={()=>show(true)}><Target aria-hidden="true" /><span>Meine Ziele{goal.count?' · '+count+'/'+goal.count:''}</span></button>
    {open&&<AnimatedDialog titleId="goals-title" overlayClassName="balance-overlay player-overlay" dialogClassName="player-dialog" onClose={()=>show(false)} closeOnEscape trapFocus lockScroll restoreFocus closeOnOverlayClick>{content()}</AnimatedDialog>}</>
}
