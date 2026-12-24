import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppTooltipLayer from '../components/AppTooltipLayer'
import CursorTooltipPortal from '../components/CursorTooltipPortal'

describe('App-Tooltips', () => {
  let removePage: () => void
  beforeEach(() => {
    vi.useFakeTimers()
    render(<AppTooltipLayer />)
    removePage = render(<>
      <button data-app-tooltip="Hinweis"><span>Start</span></button>
      <div>Außerhalb</div>
    </>).unmount
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true, value: () => screen.getByText('Start'),
    })
  })

  afterEach(() => {
    Reflect.deleteProperty(document, 'elementFromPoint')
    vi.useRealTimers()
  })

  const wait = () => act(() => { vi.advanceTimersByTime(600) })

  it('verwirft den Timer beim schnellen Überfahren', () => {
    const target = screen.getByText('Start')
    fireEvent.pointerOver(target)
    fireEvent.pointerOut(target, { relatedTarget: screen.getByText('Außerhalb') })
    wait()
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('verhindert das Mitziehen auch bei fehlendem pointerout', () => {
    fireEvent.pointerOver(screen.getByText('Start'))
    wait()
    expect(screen.getByRole('tooltip').textContent).toBe('Hinweis')
    fireEvent.pointerMove(screen.getByText('Außerhalb'))
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('entfernt den Hinweis beim Seitenwechsel auch bei stillstehender Maus', async () => {
    fireEvent.pointerOver(screen.getByText('Start'))
    wait()
    await act(async () => { removePage() })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('zeigt den Tastaturhinweis am Fokus und beendet ihn beim Wechsel zur Maus', () => {
    fireEvent.keyDown(document, { key: 'Tab' })
    screen.getByRole('button').focus()
    wait()
    expect(screen.getByRole('tooltip').textContent).toBe('Hinweis')
    fireEvent.pointerMove(screen.getByText('Außerhalb'))
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('beendet den Diagrammhinweis beim Verlassen der Zeichenfläche', () => {
    render(<div className="recharts-wrapper" data-testid="chart">
      <CursorTooltipPortal active>Diagramm</CursorTooltipPortal>
    </div>)
    const chart = screen.getByTestId('chart')
    fireEvent.pointerMove(chart)
    expect(screen.getByRole('tooltip').textContent).toBe('Diagramm')
    fireEvent.pointerLeave(chart)
    fireEvent.pointerMove(screen.getByText('Außerhalb'))
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
