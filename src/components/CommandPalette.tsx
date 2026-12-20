import { Search, X, Command } from 'lucide-react'
import '../styles/components/quick-dialog.css'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { GlobalUiIconName } from './GlobalUiIcon.tsx'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedWorkspaceWindow from '../motion/AnimatedWorkspaceWindow.tsx'
import '../styles/components/command-palette.css'

export interface CommandPaletteCommand {
  id: string
  title: string
  detail: string
  section: string
  icon: GlobalUiIconName
  shortcut?: string
  keywords?: string[]
  onSelect: () => void | Promise<void>
}

interface CommandPaletteProps {
  commands: CommandPaletteCommand[]
  contextLabel: string
  onClose: () => void
  paletteStyle?: CSSProperties
}

function normalizeSearchValue(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export default function CommandPalette({ commands, contextLabel, onClose, paletteStyle }: CommandPaletteProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const resultRefs = useRef(new Map<string, HTMLButtonElement>())
  const resultsContainerRef = useRef<HTMLDivElement>(null)
  const searchInputId = useId()
  const resultsListId = useId()
  const [music, setMusic] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const filteredCommands = useMemo(() => {
    const normalizedQuery = normalizeSearchValue(query)
    if (!normalizedQuery) {
      return commands.filter(command => (command.section === 'Musikstile') === music)
    }

    return commands.filter((command) => {
      const searchParts = [
        command.title,
        command.detail,
        command.section,
        command.shortcut,
        ...(command.keywords ?? []),
      ]

      return normalizeSearchValue(searchParts.join(' ')).includes(normalizedQuery)
    })
  }, [commands, music, query])

  const activeCommandId =
    filteredCommands.length > 0 && activeIndex >= 0 && activeIndex < filteredCommands.length
      ? `command-palette-option-${filteredCommands[activeIndex]?.id}`
      : undefined

  useEffect(() => {
    setActiveIndex(0)
  }, [query, commands, music])

  useEffect(() => {
    if (activeIndex < filteredCommands.length) {
      return
    }

    setActiveIndex(0)
  }, [activeIndex, filteredCommands.length])

  const setResultRef = useCallback((commandId: string, node: HTMLButtonElement | null) => {
    if (node) {
      resultRefs.current.set(commandId, node)
      return
    }

    resultRefs.current.delete(commandId)
  }, [])

  const focusCommandAtIndex = useCallback((index: number) => {
    const command = filteredCommands[index]
    if (!command) {
      return
    }

    setActiveIndex(index)
    const target = resultRefs.current.get(command.id)
    target?.focus({ preventScroll: true })
  }, [filteredCommands])

  const selectCommandAtIndex = useCallback((index: number) => {
    const command = filteredCommands[index]
    if (!command) {
      return
    }

    onClose()
    void command.onSelect()
  }, [filteredCommands, onClose])

  useEffect(() => {
    const activeCommand = filteredCommands[activeIndex]
    if (!activeCommand) {
      return
    }

    const activeButton = resultRefs.current.get(activeCommand.id)
    const container = resultsContainerRef.current
    if (!activeButton || !container) {
      return
    }

    const containerRect = container.getBoundingClientRect()
    const buttonRect = activeButton.getBoundingClientRect()
    const scrollPadding = 8

    if (buttonRect.top < containerRect.top + scrollPadding) {
      container.scrollTo({
        top: container.scrollTop + (buttonRect.top - containerRect.top) - scrollPadding,
        behavior: 'smooth',
      })
    } else if (buttonRect.bottom > containerRect.bottom - scrollPadding) {
      container.scrollTo({
        top: container.scrollTop + (buttonRect.bottom - containerRect.bottom) + scrollPadding,
        behavior: 'smooth',
      })
    }
  }, [activeIndex, filteredCommands])

  const handleInputKeyDown = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusCommandAtIndex(activeIndex === 0 ? 0 : Math.min(activeIndex + 1, filteredCommands.length - 1))
        return
      case 'ArrowUp':
        event.preventDefault()
        focusCommandAtIndex(activeIndex <= 0 ? Math.max(filteredCommands.length - 1, 0) : activeIndex - 1)
        return
      case 'Home':
        event.preventDefault()
        focusCommandAtIndex(0)
        return
      case 'End':
        event.preventDefault()
        focusCommandAtIndex(Math.max(filteredCommands.length - 1, 0))
        return
      case 'Enter':
        if (filteredCommands.length === 0) {
          return
        }

        event.preventDefault()
        selectCommandAtIndex(activeIndex)
        return
    }
  }, [activeIndex, filteredCommands.length, focusCommandAtIndex, selectCommandAtIndex])

  const handleCommandKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const grid = resultsContainerRef.current
    const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1
    const last = filteredCommands.length - 1
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowLeft':
        event.preventDefault()
        focusCommandAtIndex((index + (event.key === 'ArrowRight' ? 1 : -1) + last + 1) % (last + 1))
        return
      case 'ArrowDown':
        event.preventDefault()
        focusCommandAtIndex(index + columns <= last ? index + columns : index % columns)
        return
      case 'ArrowUp':
        event.preventDefault()
        focusCommandAtIndex(index >= columns ? index - columns : index + Math.floor((last - index) / columns) * columns)
        return
      case 'Home':
        event.preventDefault()
        focusCommandAtIndex(0)
        return
      case 'End':
        event.preventDefault()
        focusCommandAtIndex(Math.max(filteredCommands.length - 1, 0))
        return
      case 'Enter':
      case ' ':
        event.preventDefault()
        selectCommandAtIndex(index)
        return
    }
  }, [filteredCommands.length, focusCommandAtIndex, selectCommandAtIndex])

  return (
    <AnimatedWorkspaceWindow
      overlayClassName="command-palette-overlay"
      shellClassName="command-palette-shell"
      titleId="command-palette-title"
      descriptionId="command-palette-description"
      onClose={onClose}
      closeOnOverlayClick
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={inputRef}
      overlayStyle={paletteStyle}
    >
      <div className="command-palette-view">
        <div className="command-palette-header">
          <h2 id="command-palette-title"><Command aria-hidden="true" /> Command Palette</h2>
          <p id="command-palette-description" className="visually-hidden">
            Suche nach Ansichten, Hilfe, Musik und den wichtigsten Aktionen der App. Kontext: {contextLabel}.
          </p>
          <div
            className="command-palette-search"
            data-app-tooltip="Aktionen filtern. Enter führt den aktiven Treffer aus."
            data-app-tooltip-align="start"
          >
            <Search size={20} aria-hidden="true" />
            <label className="visually-hidden" htmlFor={searchInputId}>
              Schnellaktionen durchsuchen
            </label>
            <input
              ref={inputRef}
              id={searchInputId}
              className="command-palette-search-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="Suche nach Start, Statistik, Musikstil, Hilfe ..."
              value={query}
              data-page-primary-focus="true"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={filteredCommands.length > 0}
              aria-controls={resultsListId}
              aria-activedescendant={activeCommandId}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
            />
          </div>
          <AnimatedButton
            ref={closeButtonRef}
            type="button"
            className="command-palette-close"
            onClick={onClose}
            data-app-tooltip="Command Palette schließen."
            data-app-tooltip-align="end"
            reveal
            revealLevel="subtle"
          >
            <X aria-hidden="true" size={20} />
            <span>Schließen</span>
          </AnimatedButton>
        </div>
        <div className="command-palette-filters" role="group" aria-label="Aktionsbereich">
          {[false, true].map(isMusic => (
            <button
              type="button"
              key={String(isMusic)}
              aria-pressed={!query.trim() && music === isMusic}
              onClick={() => {
                setMusic(isMusic)
                setQuery('')
                setActiveIndex(0)
              }}
            >
              {isMusic ? 'Musikstile' : 'Aktionen'}
            </button>
          ))}
          <span role="status">{query.trim() ? 'Suchergebnisse' : contextLabel} · {filteredCommands.length}</span>
        </div>
        <div
          ref={resultsContainerRef}
          id={resultsListId}
          className="command-palette-results"
          role="listbox"
          aria-label="Schnellaktionen"
        >
          {filteredCommands.length === 0 ? (
            <div className="command-palette-empty" role="status" aria-live="polite">
              <span className="command-palette-empty-title">Keine passende Aktion gefunden</span>
              <span className="command-palette-empty-copy">
                Versuche es mit Begriffen wie Hilfe, Spielstände, Statistik, Galerie oder Musik.
              </span>
            </div>
          ) : (
            filteredCommands.map((command, index) => (
              <button
                key={command.id}
                ref={node => setResultRef(command.id, node)}
                id={`command-palette-option-${command.id}`}
                type="button"
                className="command-palette-item"
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={index === activeIndex ? 0 : -1}
                onFocus={() => setActiveIndex(index)}
                onClick={() => selectCommandAtIndex(index)}
                onKeyDown={event => handleCommandKeyDown(event, index)}
                data-app-tooltip={command.detail}
                data-app-tooltip-align="start"
                aria-description={command.detail}
              >
                <span>
                  <small>{command.section}</small>
                  {command.title}
                </span>
                {command.shortcut && <kbd className="command-palette-item-shortcut">{command.shortcut}</kbd>}
              </button>
            ))
          )}
        </div>
      </div>
    </AnimatedWorkspaceWindow>
  )
}
