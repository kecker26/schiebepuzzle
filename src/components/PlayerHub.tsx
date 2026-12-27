import { useEffect, useState } from 'react'
import { Settings, X } from 'lucide-react'
import AnimatedDialog from '../motion/AnimatedDialog'
import { loadPreference, player, preference } from '../app/playerProfile'
import { THEME_INTENSITIES, useOptionalTheme } from '../contexts/ThemeContext'
import audio from '../services/AudioService'
import { emptyTileLevels, readEmptyTileLevel, saveEmptyTileLevel } from '../screens/puzzle/EmptyTileMarker'
import PracticeBoard from './PracticeBoard'
import '../styles/components/player-hub.css'

export function Tutorial({board,cols}:{board?:number[];cols?:number}={}) {
  const [open, setOpen] = useState(false)
  return <><button type="button" onClick={() => setOpen(true)}>{board?'Ab dieser Stelle trainieren':'Probepuzzle'}</button>
    {open && <AnimatedDialog titleId="intro-title" overlayClassName="balance-overlay player-overlay" dialogClassName="player-dialog"
      onClose={() => setOpen(false)} closeOnEscape trapFocus restoreFocus closeOnOverlayClick>
      <div className="player-row"><h2 id="intro-title">{board?'Training ab dem aktuellen Brett':'Dein erstes Puzzle'}</h2><button onClick={() => setOpen(false)} aria-label="Schließen"><X /></button></div>
      <PracticeBoard initial={board} cols={cols} />
    </AnimatedDialog>}</>
}

const switches = [
  ['largeText','Größere Schrift'], ['contrast','Mehr Kontrast'], ['still','Bewegung reduzieren'],
  ['hideBoard','Letztes Brett verdecken'], ['spokenBoard','Brett als Text anzeigen · Nachbarfelder und Ziele ohne Zugempfehlung'],
  ['askAid','Vor der ersten Spielhilfe nachfragen'], ['recordMoves','Eigene Zugfolge für die Wiedergabe speichern'],
  ['historyOptIn','Bildsuchen auf diesem Gerät merken'], ['localOnly','Fotos nur lokal verarbeiten'],
  ['ai-titles','Externe KI für Titel'], ['ai-tags','Externe KI für Galerie-Tags'], ['ai-effects','Externe KI für Gewinneffekte'],
  ['backupPreferences','Darstellung, Musik und Bedienung mitsichern'],
] as const

export function applyDisplay() {
  for (const key of ['largeText','contrast','still']) document.documentElement.classList.toggle('player-' + key, loadPreference(key, false))
}

function Profiles() {
  const profiles: { id: string; name: string }[] = [{ id: '', name: 'Standard' }]
  try {
    const saved=JSON.parse(localStorage.getItem('puzzle-players') || '[]')
    if(Array.isArray(saved)) profiles.push(...saved.filter(p=>p && typeof p.name==='string' && /^[a-f0-9-]{36}$/.test(p.id)))
  } catch { /* Standardprofil bleibt verfügbar. */ }
  function change(id: string) {
    localStorage.setItem('puzzle-player', id)
    location.reload()
  }
  return <div className="player-row">
    <select aria-label="Aktives Profil" value={player} onChange={e => change(e.target.value)}>
      {profiles.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
    </select>
    <button onClick={() => {
      const name = window.prompt('Name des neuen lokalen Profils')?.trim()
      if (!name || profiles.some(p => p.name === name)) return
      const id = crypto.randomUUID()
      localStorage.setItem('puzzle-players', JSON.stringify([...profiles.slice(1), { name, id }]))
      change(id)
    }}>Neues Profil</button></div>
}

export default function PlayerHub() {
  const [open,setOpen] = useState(false)
  const [provider,setProvider]=useState('')
  useEffect(()=>{
    if(open) void fetch('/api/ai-provider').then(r=>r.json()).then(data=>setProvider([data.provider,data.fallback].filter(Boolean).join(' → '))).catch(()=>setProvider('Nicht verfügbar'))
  },[open])
  const theme = useOptionalTheme()
  const [,redraw] = useState(0)
  const update = () => { applyDisplay(); redraw(x => x + 1) }
  return <>
    <button className="start-screen-button player-settings" type="button" onClick={() => setOpen(true)}><Settings /> Einstellungen</button>
    {open && <AnimatedDialog titleId="player-title" overlayClassName="balance-overlay player-overlay" dialogClassName="player-dialog"
      onClose={() => setOpen(false)} closeOnEscape trapFocus lockScroll restoreFocus closeOnOverlayClick>
      <div className="player-row"><h2 id="player-title">Einstellungen</h2><button onClick={() => setOpen(false)} aria-label="Schließen"><X /></button></div>
      <h3>Lokales Spielerprofil</h3><Profiles />
      <p>Eigene Spielstände, Statistik, Galerie, Sammlungen und Backups. Ein Wechsel lädt die App neu. Kein Passwortschutz.</p>
      <h3>Darstellung und Bedienung</h3>
      <div className="player-row">
        {theme && <><button onClick={theme.toggleMode}>{theme.mode === 'dark' ? 'Heller Modus' : 'Dunkler Modus'}</button>
          <button onClick={theme.toggleEmotionTheme} aria-pressed={theme.emotionThemeEnabled}>Motivfarben</button>
          <select aria-label="Farbintensität" value={theme.intensity} onChange={e => theme.setIntensity(e.target.value as typeof theme.intensity)}>
            {THEME_INTENSITIES.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select></>}
        <select aria-label="Leerfeld" value={readEmptyTileLevel()} onChange={e => { saveEmptyTileLevel(e.target.value as typeof emptyTileLevels[number]); update() }}>
          {emptyTileLevels.map(l => <option key={l} value={l}>Leerfeld · {l}</option>)}
        </select>
      </div>
      {switches.map(([key,label]) => <div key={key}>
        {key === 'historyOptIn' && <><h3>Bildsuche und KI</h3><p>Anbieter für Bildanalyse und Titel · {provider || 'Wird geprüft'}. Je nach Serverkonfiguration erhalten externe Anbieter verkleinerte Bilder. Im lokalen Modus bleiben eigene Fotos auf diesem Rechner. Eine Online-Suche oder ein Prompt überträgt weiterhin deinen Suchtext.</p></>}
        <label><input type="checkbox" checked={loadPreference(key, key.startsWith('ai-') || key === 'askAid')}
          disabled={key.startsWith('ai-') && loadPreference('localOnly',false)}
          onChange={e => { preference(key,e.target.checked); update() }} /> {label}</label></div>)}
      <h3>Musik und Spielgeräusche</h3>
      <div className="player-row">
        <button onClick={() => { audio.setMusicMuted(false); audio.setMusicVolume(0.15); preference('silentEffects', true); update() }}>Ruhig</button>
        <button onClick={() => { audio.setMusicMuted(true); preference('silentEffects', false); update() }}>Nur Spielgeräusche</button>
        <button onClick={() => { preference('ownSound', [audio.getMusicVolume(),audio.getMusicMuted(),loadPreference('silentEffects',false),audio.getSelectedMusicStyle()]); update() }}>Eigene Auswahl merken</button>
        <button disabled={!loadPreference('ownSound',null)} onClick={() => {
          const [volume, muted, effects,style] = loadPreference<[number,boolean,boolean,ReturnType<typeof audio.getSelectedMusicStyle>?]>('ownSound',[0.5,false,false])
          if(style) audio.setSelectedMusicStyle(style)
          audio.setMusicVolume(volume); audio.setMusicMuted(muted); preference('silentEffects',effects); update()
        }}>Eigene Auswahl laden</button>
      </div>
      <label><input type="checkbox" checked={!loadPreference('silentEffects',false)} onChange={e => { preference('silentEffects',!e.target.checked); update() }} /> Spielgeräusche</label>
      <label>Musik <input type="range" min="0" max="1" step="0.01" value={audio.getMusicMuted()?0:audio.getMusicVolume()}
        onChange={e => { audio.setMusicMuted(!Number(e.target.value)); audio.setMusicVolume(Number(e.target.value)); update() }} /></label>
      <div className="player-row"><Tutorial /><button onClick={() => {
        for (const key of ['largeText','contrast','still','hideBoard','spokenBoard']) preference(key,false)
        theme?.setIntensity('balanced'); saveEmptyTileLevel('Standard'); update()
      }}>Darstellung zurücksetzen</button></div>
    </AnimatedDialog>}
  </>
}
