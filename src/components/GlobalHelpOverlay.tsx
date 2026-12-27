import { Tutorial } from './PlayerHub'
import { Search, X, CircleHelp } from 'lucide-react'
import '../styles/components/quick-dialog.css'
import { useCallback, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ALL_HELP_CONTEXTS, getHelpView, type HelpContext, type HelpSection } from '../app/helpRegistry.ts'
import { useAccessibilityAnnouncer } from '../app/accessibilityAnnouncer.tsx'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedReveal from '../motion/AnimatedReveal.tsx'
import AnimatedWorkspaceWindow from '../motion/AnimatedWorkspaceWindow.tsx'
import '../styles/components/global-help-overlay.css'

interface GlobalHelpOverlayProps {
  helpContext: HelpContext
  onClose: () => void
  paletteStyle?: CSSProperties
}

function matchesSearch(section: HelpSection, query: string): HelpSection | null {
  if (!query) return section

  const lowerQuery = query.toLowerCase()
  const matchingItems = section.items.filter(
    (item) =>
      item.label.toLowerCase().includes(lowerQuery)
      || item.detail?.toLowerCase().includes(lowerQuery)
      || item.keys?.some((key) => key.toLowerCase().includes(lowerQuery))
  )

  if (matchingItems.length === 0) {
    if (section.title.toLowerCase().includes(lowerQuery)) {
      return section
    }
    return null
  }

  return { ...section, items: matchingItems }
}

export default function GlobalHelpOverlay({ helpContext, onClose, paletteStyle }: GlobalHelpOverlayProps) {
  const announceAccessibility = useAccessibilityAnnouncer()
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const scrollRegionRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeContext, setActiveContext] = useState<HelpContext>(helpContext)

  const helpView = useMemo(() => getHelpView(activeContext), [activeContext])

  const contextOptions = useMemo(
    () =>
      ALL_HELP_CONTEXTS.map((ctx) => {
        const view = getHelpView(ctx)
        return { value: ctx, label: `${view.kicker}: ${view.title}` }
      }),
    []
  )

  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return helpView.sections
    return helpView.sections
      .map((section) => matchesSearch(section, searchQuery.trim()))
      .filter((section): section is HelpSection => section !== null)
  }, [helpView.sections, searchQuery])

  const [topic, setTopic] = useState(0)
  const searching = Boolean(searchQuery.trim())
  const visibleSections = searching ? filteredSections : helpView.sections.slice(topic, topic + 1)

  function selectTopic(index: number) {
    setTopic(index)
    setSearchQuery('')
    if (scrollRegionRef.current) scrollRegionRef.current.scrollTop = 0
  }

  const handleContextChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextContext = event.target.value as HelpContext
    const nextView = getHelpView(nextContext)
    setActiveContext(nextContext)
    setTopic(0)
    setSearchQuery('')
    announceAccessibility(`Hilfekontext gewechselt: ${nextView.kicker}. ${nextView.title}.`)
    const scrollRegion = scrollRegionRef.current
    if (scrollRegion) {
      scrollRegion.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [announceAccessibility])

  const handleSearchChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    if (scrollRegionRef.current) scrollRegionRef.current.scrollTop = 0
    setSearchQuery(event.target.value)
  }, [])

  const handleSearchKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && searchQuery) {
      event.preventDefault()
      event.stopPropagation()
      setSearchQuery('')
    }
  }, [searchQuery])

  const handleScrollRegionKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const scrollRegion = scrollRegionRef.current
    if (!scrollRegion) {
      return
    }

    const lineStep = 72
    const pageStep = Math.max(160, Math.round(scrollRegion.clientHeight * 0.85))
    let nextScrollTop: number | null = null

    switch (event.key) {
      case 'ArrowDown':
        nextScrollTop = scrollRegion.scrollTop + lineStep
        break
      case 'ArrowUp':
        nextScrollTop = scrollRegion.scrollTop - lineStep
        break
      case 'PageDown':
        nextScrollTop = scrollRegion.scrollTop + pageStep
        break
      case 'PageUp':
        nextScrollTop = scrollRegion.scrollTop - pageStep
        break
      case 'Home':
        nextScrollTop = 0
        break
      case 'End':
        nextScrollTop = scrollRegion.scrollHeight
        break
      case ' ':
      case 'Spacebar':
        nextScrollTop = scrollRegion.scrollTop + (event.shiftKey ? -pageStep : pageStep)
        break
      default:
        return
    }

    event.preventDefault()
    scrollRegion.scrollTo({
      top: Math.max(0, nextScrollTop),
      behavior: 'smooth',
    })
  }, [])


  return (
    <AnimatedWorkspaceWindow
      overlayClassName="global-help-overlay"
      shellClassName="global-help-shell"
      titleId="global-help-title"
      descriptionId="global-help-description"
      onClose={onClose}
      closeOnOverlayClick
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={closeButtonRef}
      overlayStyle={paletteStyle}
    >
      <div className="global-help-view">
        <p id="global-help-search-hint" className="visually-hidden">
          Gib hier Shortcuts, Funktionen oder Bereichsnamen ein, um die Hilfe zu filtern.
        </p>
        <p id="global-help-context-hint" className="visually-hidden">
          Wechselt die Hilfe zwischen Auswahl, Spielständen, Statistik, Galerie, Zuschnitt und Puzzle.
        </p>
        <p id="global-help-scroll-hint" className="visually-hidden">
          Mit Pfeiltasten, Bild hoch, Bild runter, Pos1, Ende und Leertaste kannst du den Hilfeinhalt scrollen.
        </p>
        <p id="global-help-description" className="visually-hidden">{helpView.description}</p>
        <div className="global-help-header"><Tutorial />
          <h2 id="global-help-title">
            <CircleHelp aria-hidden="true" /> <span aria-hidden="true">Hilfe</span>
            <span className="visually-hidden">Shortcuts und Bedienung</span>
          </h2>
          <select
            className="global-help-context-select"
            value={activeContext}
            onChange={handleContextChange}
            aria-label="Hilfekontext wechseln"
            aria-describedby="global-help-context-hint"
            data-app-tooltip="Hilfethema manuell wechseln."
            data-app-tooltip-align="end"
          >
            {contextOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div
            className="global-help-search-shell"
            data-app-tooltip="Hilfeeinträge nach Shortcut, Bereich oder Funktion filtern."
            data-app-tooltip-align="start"
          >
            <Search size={20} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className="global-help-search"
              placeholder="Shortcut oder Funktion suchen ..."
              value={searchQuery}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              aria-label="Shortcuts und Funktionen durchsuchen"
              aria-describedby="global-help-search-hint"
            />
          </div>
          <AnimatedButton
            ref={closeButtonRef}
            className="global-help-close"
            data-page-primary-focus="true"
            onClick={onClose}
            reveal
            revealLevel="subtle"
          >
            <X aria-hidden="true" size={20} />
            <span>Schließen</span>
          </AnimatedButton>
        </div>

        <div className="global-help-body">
          <select
            className="global-help-topic-select"
            aria-label="Hilfethema wählen"
            value={searching ? '' : topic}
            onChange={event => selectTopic(Number(event.target.value))}
          >
            {searching && <option value="" disabled>Suchergebnisse</option>}
            {helpView.sections.map((section, index) => (
              <option key={section.title} value={index}>{section.title} ({section.items.length})</option>
            ))}
          </select>
          <nav className="global-help-topics" aria-label="Inhaltsverzeichnis">
            {[false, true].map(global => (
              <div key={String(global)}>
                <h3>{global ? 'Allgemein' : helpView.kicker}</h3>
                {helpView.sections.map((section, index) => Boolean(section.isGlobal) === global && (
                  <button
                    key={section.title}
                    type="button"
                    aria-pressed={!searching && topic === index}
                    onClick={() => selectTopic(index)}
                  >
                    {section.title}
                    <small aria-hidden="true">{section.items.length}</small>
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div
            ref={scrollRegionRef}
            className="global-help-view-inner"
            tabIndex={0}
            data-tab-actionable="true"
            role="region"
            aria-label="Shortcuts und Bedienung"
            aria-describedby="global-help-description global-help-scroll-hint"
            onKeyDown={handleScrollRegionKeyDown}
          >
            {visibleSections.length === 0 && (
              <div className="global-help-empty" role="status">
                <p>Keine Treffer für <strong>„{searchQuery}“</strong>.</p>
                <p>Versuche einen anderen Suchbegriff oder lösche das Suchfeld.</p>
              </div>
            )}
            {visibleSections.map(section => (
              <AnimatedReveal key={section.title} level="subtle">
                <h3>{section.title}</h3>
                <ul>
                  {section.items.map(item => (
                    <li key={item.label}>
                      <div>
                        <strong>{item.label}</strong>
                        {item.detail && <span>{item.detail}</span>}
                      </div>
                      {item.keys && (
                        <div className="global-help-keys">
                          {item.keys.map(key => <kbd key={key} className="global-help-key">{key}</kbd>)}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </AnimatedReveal>
            ))}
          </div>
        </div>
      </div>
    </AnimatedWorkspaceWindow>
  )
}
