import { useMemo } from 'react'
import { StatsReset } from './StatsControls'
import { ArrowUp, ChevronLeft, ChevronRight, ExternalLink, Medal } from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import type { ChallengeMedal } from '../../types/index.ts'
import { formatChallengeMedalLabel, getChallengeMedalEmoji, getChallengeMedalRank } from '../../utils/galleryChallenge.ts'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import type { GroupedMotifCard, MedalDistributionDatum } from './UploadMedalStatsUtils.ts'
import { formatDate, formatSeriesTimeDelta, formatTime } from './uploadUtils.ts'

const PAGE_SIZE = 5

export interface MedalSelection {
  filter: ChallengeMedal | 'all'
  sort: 'recent' | 'best'
  page: number
  motifKey: string | null
  series: Record<string, string>
}

interface MedalProps {
  cards: GroupedMotifCard[]
  distribution: MedalDistributionDatum[]
  selection: MedalSelection
  onChange: (selection: MedalSelection) => void
  onOpen: (motifKey: string, entryId: string) => void
  onTop: () => void
}

function movesLabel(moves: number) {
  return `${moves} ${moves === 1 ? 'Zug' : 'Züge'}`
}

function movesDelta(delta: number) {
  return delta === 0 ? 'Gleich' : `${movesLabel(Math.abs(delta))} ${delta < 0 ? 'weniger' : 'mehr'}`
}

function shortDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '–' : date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
}

function MedalComparison({ card, selection, onChange, onOpen }: Pick<MedalProps, 'selection' | 'onChange' | 'onOpen'> & {
  card: GroupedMotifCard
}) {
  const series = card.series.find(item => item.targetId === selection.series[card.motifKey]) ?? card.series[0]
  const ascent = card.ascents[card.ascents.length - 1]
  const medal = series?.bestMedal ?? card.bestMedal
  const label = formatChallengeMedalLabel(medal)
  const difficulty = series?.targetDifficultyLabel ?? formatDifficultyLabel(ascent.config)
  const time = series?.timeDeltaToTarget ?? null
  const moves = series?.movesDeltaToTarget ?? null
  const comparison = time === 0 && moves === 0 ? 'Gleichstand'
    : time !== null && moves !== null && time <= 0 && moves <= 0 ? 'Vorsprung' : series?.fixedGoal ? 'Abstand zum Goldziel' : 'Abstand zur Vorlage'
  const open = () => onOpen(card.motifKey, series?.bestAttemptId ?? card.bestEntryId)
  const image = card.sourceImage || card.previewImage

  return (
    <section className="medal-detail" aria-label="Vergleich der ausgewählten Challenge-Serie">
      <div className="medal-hero">
        <button type="button" className="medal-picture" onClick={open}
          aria-label={`Vollständige Detailkarte für das ${label}-Motiv öffnen`}>
          {image ? <img src={image} alt="" onError={event => {
            if (card.previewImage && event.currentTarget.getAttribute('src') !== card.previewImage) {
              event.currentTarget.src = card.previewImage
            }
          }} /> : <Medal aria-hidden="true" />}
        </button>
        <div className="medal-facts">
          <h3 aria-live="polite"><span aria-hidden="true">{getChallengeMedalEmoji(medal)}</span>{label}</h3>
          {card.series.length > 1 ? (
            <select aria-label="Challenge-Serie dieses Motivs auswählen" value={series.targetId}
              onChange={event => onChange({ ...selection, series: {
                ...selection.series, [card.motifKey]: event.target.value,
              } })}>
              {card.series.map((item, index) => (
                <option key={item.targetId} value={item.targetId}>Serie {index + 1} von {card.series.length}</option>
              ))}
            </select>
          ) : series ? <span className="medal-single">Serie 1 von 1</span> : null}
          <p>{difficulty}{series && ` · ${series.attemptCount} ${series.attemptCount === 1 ? 'Versuch' : 'Versuche'}`}</p>
          <button type="button" onClick={open}><ExternalLink aria-hidden="true" />Details öffnen</button>
        </div>
      </div>
      <table aria-label={series?.fixedGoal ? 'Vergleich mit dem Goldziel' : 'Vergleich mit der Vorlage'}>
        <thead><tr><td /><th scope="col">Zeit</th><th scope="col">Nettozüge</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row">{series?.fixedGoal ? 'Goldziel' : 'Vorlage'}</th>
            {series && series.targetTime !== null && series.targetMoves !== null ? (
              <><td>{formatTime(series.targetTime)}</td><td>{movesLabel(series.targetMoves)}</td></>
            ) : <td colSpan={2}>Vorlage nicht vorhanden</td>}
          </tr>
          <tr>
            <th scope="row">{series ? 'Bester Versuch' : 'Medaillenlauf'}</th>
            <td>{formatTime(series?.bestAttemptTime ?? ascent.time)}</td>
            <td>{movesLabel(series?.bestAttemptMoves ?? ascent.moves)}</td>
          </tr>
          <tr className="medal-delta">
            <th scope="row">{comparison}</th>
            {time !== null && moves !== null ? (
              <>
                <td data-worse={time > 0}>{formatSeriesTimeDelta(time)}</td>
                <td data-worse={moves > 0}>{movesDelta(moves)}</td>
              </>
            ) : <td colSpan={2}>Nicht vergleichbar</td>}
          </tr>
        </tbody>
      </table>
    </section>
  )
}

export default function UploadStatsMedals({ cards, distribution, selection, onChange, onOpen, onTop }: MedalProps) {
  const { filter, sort } = selection
  const filtered = useMemo(() => cards.filter(card => filter === 'all' || card.bestMedal === filter)
    .sort((left, right) => {
      const byRank = sort === 'best' ? getChallengeMedalRank(right.bestMedal) - getChallengeMedalRank(left.bestMedal) : 0
      return byRank || Date.parse(right.latestAscentDate) - Date.parse(left.latestAscentDate)
    }), [cards, filter, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(selection.page, pages)
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const selected = visible.find(card => card.motifKey === selection.motifKey) ?? visible[0]
  const changePage = (next: number) => onChange({ ...selection, page: next, motifKey: null })
  const changeFilter = (value: MedalSelection['filter']) =>
    onChange({ ...selection, filter: value, page: 1, motifKey: null })

  return (
    <article className="medal-view" aria-label="Medaillen-Aufstiege">
      <div className="medal-toolbar stats-filters">
        <div className="medal-filters" role="group" aria-label="Aktuelle beste Medaillen pro Motiv"
          onKeyDown={handleDirectionalFocusNavigation}>
          <button type="button" aria-pressed={filter === 'all'} onClick={() => changeFilter('all')}>
            <Medal aria-hidden="true" />Alle <strong>{cards.length}</strong>
          </button>
          {distribution.map(({ key, label, value }) => (
            <button type="button" key={key} aria-pressed={filter === key} data-app-tooltip={label}
              aria-label={`${label} · ${value} ${value === 1 ? 'Motiv' : 'Motive'}`}
              onClick={() => changeFilter(filter === key ? 'all' : key)}>
              <span aria-hidden="true">{getChallengeMedalEmoji(key)}</span>
              <span className="medal-filter-name">{label}</span> <strong>{value}</strong>
            </button>
          ))}
        </div>
        {filter !== 'all' && <StatsReset onReset={() => changeFilter('all')} />}
        <label><span>Sortierung</span>
          <select aria-label="Medaillen-Motive sortieren" value={sort} onChange={event => onChange({
            ...selection, sort: event.target.value === 'best' ? 'best' : 'recent', page: 1, motifKey: null,
          })}>
            <option value="recent">Neuester Aufstieg</option>
            <option value="best">Beste Medaille</option>
          </select>
        </label>
      </div>

      {selected ? (
        <div className="medal-split">
          <div className="medal-browser">
            <div className="medal-list" role="group" aria-label="Medaillen-Motive" onKeyDown={handleDirectionalFocusNavigation}>
              {visible.map((card, index) => (
                <button key={card.bestEntryId} type="button" aria-pressed={selected === card}
                  data-app-tooltip={`${card.bestMedalLabel} · ${formatDate(card.latestAscentDate)}`}
                  aria-label={`Motiv ${(page - 1) * PAGE_SIZE + index + 1} · ${card.bestMedalLabel} · ${formatDate(card.latestAscentDate)}`}
                  onClick={() => onChange({ ...selection, motifKey: card.motifKey })}>
                  {card.previewImage ? <img src={card.previewImage} alt="" /> : <Medal aria-hidden="true" />}
                  <span aria-hidden="true">{getChallengeMedalEmoji(card.bestMedal)}</span>
                  <strong>{card.bestMedalLabel}</strong>
                  <time dateTime={card.latestAscentDate}>{shortDate(card.latestAscentDate)}</time>
                </button>
              ))}
            </div>
            {pages > 1 && (
              <nav className="medal-pages" aria-label="Medaillen-Motivseiten">
                <button type="button" aria-label="Vorherige Motivseite" disabled={page === 1}
                  onClick={() => changePage(page - 1)}><ChevronLeft aria-hidden="true" /></button>
                <select aria-label="Motivseite wählen" value={page} onChange={event => changePage(Number(event.target.value))}>
                  {Array.from({ length: pages }, (_, index) =>
                    <option key={index} value={index + 1}>Seite {index + 1} von {pages}</option>)}
                </select>
                <button type="button" aria-label="Nächste Motivseite" disabled={page === pages}
                  onClick={() => changePage(page + 1)}><ChevronRight aria-hidden="true" /></button>
              </nav>
            )}
          </div>
          <MedalComparison card={selected} selection={selection} onChange={onChange} onOpen={onOpen} />
        </div>
      ) : (
        <div className="medal-empty" role="status">
          <Medal aria-hidden="true" />
          {cards.length === 0 || filter === 'all' ? (
            <><strong>Noch keine Medaillen-Aufstiege vorhanden.</strong><p>Schließe eine Challenge mit einer Medaille ab.</p></>
          ) : (
            <p>Keine Motive mit {formatChallengeMedalLabel(filter)} gefunden.</p>
          )}
        </div>
      )}
      <button type="button" className="medal-top" onClick={() => onTop()}><ArrowUp aria-hidden="true" />Zum Seitenanfang</button>
    </article>
  )
}
