import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet } from 'framework7-react'
import { Clock3, Keyboard } from 'lucide-react'
import styles from './TimePicker.module.css'

const DIAL_SIZE = 280
const OUTER_RADIUS = 112
const INNER_RADIUS = 64
const INNER_THRESHOLD = 88

const pad = (n) => String(n).padStart(2, '0')
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

function parseValue(value = '08:00') {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '')
  if (!match) return { hour: 8, minute: 0 }
  return {
    hour: clamp(Number(match[1]), 0, 23),
    minute: clamp(Number(match[2]), 0, 59),
  }
}

function prefers24Hour() {
  try {
    return Intl.DateTimeFormat(undefined, { hour: 'numeric' })
      .resolvedOptions()
      .hour12 === false
  } catch {
    return false
  }
}

function dialPosition(value, radius, count, size = DIAL_SIZE) {
  const angle = (value * 2 * Math.PI) / count
  return {
    left: `${size / 2 + radius * Math.sin(angle)}px`,
    top: `${size / 2 - radius * Math.cos(angle)}px`,
  }
}

function handAngle(hour, minute, view, is24Hour) {
  if (view === 'minute') return minute * 6
  if (!is24Hour) return (hour % 12 || 12) * 30
  return (hour < 12 ? hour : hour - 12) * 30
}

function handLength(hour, view, is24Hour) {
  if (view === 'minute' || !is24Hour) return OUTER_RADIUS
  return hour < 12 ? OUTER_RADIUS : INNER_RADIUS
}

/**
 * Material 3 time picker rendered inside a confirmation sheet.
 * The value is always 24h `HH:mm`. OK commits the draft; Cancel, the scrim or
 * a swipe dismiss it.
 */
export default function TimePicker({
  opened = false,
  value = '08:00',
  title = 'Seleccionar hora',
  onConfirm,
  onCancel,
}) {
  const is24Hour = useRef(prefers24Hour()).current
  const [draft, setDraft] = useState(() => parseValue(value))
  const [hourText, setHourText] = useState('08')
  const [minuteText, setMinuteText] = useState('00')
  const [period, setPeriod] = useState(() => (parseValue(value).hour >= 12 ? 'PM' : 'AM'))
  const [mode, setMode] = useState('dial')
  const [view, setView] = useState('hour')
  const [portalRoot, setPortalRoot] = useState(() =>
    typeof document !== 'undefined' ? document.getElementById('framework7-root') : null
  )
  const confirmedRef = useRef(false)
  const dialRef = useRef(null)
  const draggingRef = useRef(false)
  const dragStartViewRef = useRef('hour')
  const dragStartButtonRef = useRef(null)
  const dragStartPointRef = useRef({ x: 0, y: 0 })
  const movedRef = useRef(false)
  const suppressClickRef = useRef(false)
  const viewRef = useRef(view)
  const periodRef = useRef(period)

  useEffect(() => {
    viewRef.current = view
    periodRef.current = period
  }, [view, period])

  useEffect(() => {
    if (!portalRoot && typeof document !== 'undefined') {
      setPortalRoot(document.getElementById('framework7-root'))
    }
  }, [portalRoot])

  useEffect(() => {
    if (!opened) return
    const parsed = parseValue(value)
    confirmedRef.current = false
    setDraft(parsed)
    setHourText(is24Hour ? pad(parsed.hour) : String(parsed.hour % 12 || 12))
    setMinuteText(pad(parsed.minute))
    setPeriod(parsed.hour >= 12 ? 'PM' : 'AM')
    setMode('dial')
    setView('hour')
  }, [opened, value, is24Hour])

  function setDraftHour(hour) {
    setDraft((prev) => ({ ...prev, hour: clamp(hour, 0, 23) }))
  }

  function setDraftMinute(minute) {
    setDraft((prev) => ({ ...prev, minute: clamp(minute, 0, 59) }))
  }

  function selectHour(hour24, advance = true) {
    setDraftHour(hour24)
    setHourText(is24Hour ? pad(hour24) : String(hour24 % 12 || 12))
    if (advance) setView('minute')
  }

  function selectMinute(minute) {
    setDraftMinute(minute)
    setMinuteText(pad(minute))
  }

  function changePeriod(nextPeriod) {
    setPeriod(nextPeriod)
    const displayHour = draft.hour % 12 || 12
    setDraftHour((displayHour % 12) + (nextPeriod === 'PM' ? 12 : 0))
    setHourText(String(displayHour))
  }

  function handleHourInput(raw) {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    setHourText(digits)
    if (!digits) return
    const number = Number(digits)
    if (is24Hour) setDraftHour(number)
    else setDraftHour((number % 12) + (period === 'PM' ? 12 : 0))
  }

  function handleMinuteInput(raw) {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    setMinuteText(digits)
    if (digits) setDraftMinute(Number(digits))
  }

  function updateFromPoint(clientX, clientY, advance = true) {
    const el = dialRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = clientX - (rect.left + rect.width / 2)
    const dy = clientY - (rect.top + rect.height / 2)
    const distance = Math.hypot(dx, dy)
    if (distance < 8) return

    let angle = Math.atan2(dx, -dy)
    if (angle < 0) angle += 2 * Math.PI
    const fraction = angle / (2 * Math.PI)

    if (viewRef.current === 'minute') {
      selectMinute(Math.round(fraction * 60) % 60)
      return
    }

    const step = Math.round(fraction * 12) % 12
    if (is24Hour) {
      selectHour(distance < INNER_THRESHOLD ? step + 12 : step, advance)
    } else {
      selectHour(
        ((step === 0 ? 12 : step) % 12) + (periodRef.current === 'PM' ? 12 : 0),
        advance
      )
    }
  }

  function handlePointerDown(event) {
    draggingRef.current = true
    movedRef.current = false
    dragStartViewRef.current = viewRef.current
    dragStartPointRef.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture?.(event.pointerId)

    const button = event.target.closest('button[data-picker-value]')
    dragStartButtonRef.current = button
    if (button) {
      const value = Number(button.dataset.pickerValue)
      if (button.dataset.pickerKind === 'hour') selectHour(value, false)
      else selectMinute(value)
    } else {
      updateFromPoint(event.clientX, event.clientY, false)
    }
  }

  function handlePointerMove(event) {
    if (!draggingRef.current) return
    const start = dragStartPointRef.current
    if (!movedRef.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) {
      movedRef.current = true
    }
    if (movedRef.current) {
      dragStartButtonRef.current = null
      updateFromPoint(event.clientX, event.clientY, false)
    }
  }

  function endDrag(event) {
    if (!draggingRef.current) return
    draggingRef.current = false
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    if (movedRef.current) {
      suppressClickRef.current = true
      setTimeout(() => { suppressClickRef.current = false }, 0)
    }
    if (dragStartViewRef.current === 'hour') setView('minute')
  }

  function handleNumberClick(kind, value, event) {
    event.stopPropagation()
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (kind === 'hour') selectHour(value, false)
    else selectMinute(value)
  }

  function handleConfirm() {
    confirmedRef.current = true
    onConfirm?.(
      `${pad(clamp(draft.hour, 0, 23))}:${pad(clamp(draft.minute, 0, 59))}`
    )
  }

  function handleSheetClosed() {
    if (!confirmedRef.current) onCancel?.()
    confirmedRef.current = false
  }

  const displayHour = is24Hour
    ? pad(draft.hour)
    : String(draft.hour % 12 || 12)
  const displayMinute = pad(draft.minute)
  const rotation = handAngle(draft.hour, draft.minute, view, is24Hour)
  const radius = handLength(draft.hour, view, is24Hour)

  const sheet = (
    <Sheet
      className={styles.sheet}
      opened={opened}
      onSheetClosed={handleSheetClosed}
      backdrop
      style={{ height: 'auto' }}
    >
      <div className={styles.content}>
        <div className={styles.dragHandle} aria-hidden="true" />
        <p className={styles.title}>{title}</p>

        <div className={styles.timeRow}>
          <div className={styles.timeFields}>
            <button
              type="button"
              className={`${styles.field}${mode === 'dial' && view === 'hour' ? ` ${styles.fieldActive}` : ''}`}
              onClick={() => { setMode('dial'); setView('hour') }}
              aria-label="Hora"
              data-testid="timepicker-hour-display"
            >
              {displayHour}
            </button>
            <span className={styles.separator}>:</span>
            <button
              type="button"
              className={`${styles.field}${mode === 'dial' && view === 'minute' ? ` ${styles.fieldActive}` : ''}`}
              onClick={() => { setMode('dial'); setView('minute') }}
              aria-label="Minutos"
              data-testid="timepicker-minute-display"
            >
              {displayMinute}
            </button>
          </div>

          {!is24Hour && (
            <div className={styles.periodColumn} role="group" aria-label="AM PM">
              {['AM', 'PM'].map((label) => (
                <button
                  key={label}
                  type="button"
                  className={`${styles.periodBtn}${period === label ? ` ${styles.periodBtnActive}` : ''}`}
                  onClick={() => changePeriod(label)}
                  aria-pressed={period === label}
                  data-testid={`timepicker-${label.toLowerCase()}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {mode === 'input' ? (
          <div className={styles.inputRow}>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              aria-label="Hora"
              value={hourText}
              onChange={(event) => handleHourInput(event.target.value)}
              data-testid="timepicker-hour-input"
            />
            <span className={styles.separator}>:</span>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              aria-label="Minutos"
              value={minuteText}
              onChange={(event) => handleMinuteInput(event.target.value)}
              data-testid="timepicker-minute-input"
            />
          </div>
        ) : (
          <div
            ref={dialRef}
            className={`${styles.dial}${is24Hour ? ` ${styles.dial24}` : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="presentation"
            data-testid="timepicker-dial"
          >
            <div
              className={styles.hand}
              style={{
                height: `${radius}px`,
                transform: `translateX(-50%) rotate(${rotation}deg)`,
              }}
              aria-hidden="true"
            />
            <div className={styles.dialCenter} aria-hidden="true" />

            {view === 'hour'
              ? Array.from({ length: 12 }, (_, step) => {
                  const outerValue = is24Hour ? step : step === 0 ? 12 : step
                  const hour24Value = is24Hour
                    ? outerValue
                    : (outerValue % 12) + (period === 'PM' ? 12 : 0)
                  const active = is24Hour
                    ? draft.hour === outerValue
                    : (draft.hour % 12 || 12) === outerValue
                  return (
                    <button
                      key={`outer-${step}`}
                      type="button"
                      className={`${styles.number}${active ? ` ${styles.numberActive}` : ''}`}
                      style={dialPosition(step, OUTER_RADIUS, 12)}
                      data-picker-kind="hour"
                      data-picker-value={hour24Value}
                      onClick={(event) => handleNumberClick('hour', hour24Value, event)}
                      aria-label={is24Hour ? `Hora ${outerValue}` : `Hora ${outerValue} de 12`}
                      aria-pressed={active}
                    >
                      {is24Hour ? pad(outerValue) : outerValue}
                    </button>
                  )
                })
              : null}

            {view === 'hour' && is24Hour
              ? Array.from({ length: 12 }, (_, step) => {
                  const hourValue = step + 12
                  const active = draft.hour === hourValue
                  return (
                    <button
                      key={`inner-${step}`}
                      type="button"
                      className={`${styles.number} ${styles.numberInner}${active ? ` ${styles.numberActive}` : ''}`}
                      style={dialPosition(step, INNER_RADIUS, 12)}
                      data-picker-kind="hour"
                      data-picker-value={hourValue}
                      onClick={(event) => handleNumberClick('hour', hourValue, event)}
                      aria-label={`Hora ${hourValue}`}
                      aria-pressed={active}
                    >
                      {pad(hourValue)}
                    </button>
                  )
                })
              : null}

            {view === 'minute'
              ? Array.from({ length: 60 }, (_, minute) => {
                  const position = dialPosition(minute, OUTER_RADIUS, 60)
                  if (minute % 5 !== 0) {
                    return (
                      <span
                        key={`tick-${minute}`}
                        className={styles.tick}
                        style={position}
                        aria-hidden="true"
                      />
                    )
                  }
                  const active = draft.minute === minute
                  return (
                    <button
                      key={`minute-${minute}`}
                      type="button"
                      className={`${styles.number}${active ? ` ${styles.numberActive}` : ''}`}
                      style={position}
                      data-picker-kind="minute"
                      data-picker-value={minute}
                      onClick={(event) => handleNumberClick('minute', minute, event)}
                      aria-label={`Minuto ${minute} de 60`}
                      aria-pressed={active}
                    >
                      {pad(minute)}
                    </button>
                  )
                })
              : null}
          </div>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.toggleBtn}
            onClick={() => setMode((prev) => (prev === 'dial' ? 'input' : 'dial'))}
            aria-label={mode === 'dial' ? 'Toggle input picker' : 'Toggle dial picker'}
            data-testid="timepicker-toggle-mode"
          >
            {mode === 'dial' ? <Keyboard size={22} /> : <Clock3 size={22} />}
          </button>

          <div className={styles.actionButtons}>
            <button
              type="button"
              className={styles.textBtn}
              onClick={() => { confirmedRef.current = true; onCancel?.() }}
              data-testid="timepicker-cancel"
            >
              Cancelar
            </button>
            <button
              type="button"
              className={`${styles.textBtn} ${styles.textBtnConfirm}`}
              onClick={handleConfirm}
              data-testid="timepicker-confirm"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  )

  return portalRoot ? createPortal(sheet, portalRoot) : sheet
}
