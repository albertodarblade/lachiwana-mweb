import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleUser, Repeat, Trash2 } from 'lucide-react'
import { Block, Button, PageContent, Sheet } from 'framework7-react'
import TagChip from '../notebooks/TagChip'
import TimePicker from '../TimePicker/TimePicker'
import {
  WEEK_DAYS, sortDaysOfWeek, getDeviceTimezone,
} from '../../utils/recurrence'
import styles from './RecurrentTaskForm.module.css'

// Hidden in the UI: new series use the device timezone, editing keeps the
// one already stored in the series.
const DEVICE_TIMEZONE = getDeviceTimezone()

function hexToRgbString(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return null
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`
}

export default function RecurrentTaskForm({
  task = null,
  members = [],
  notebookTags = [],
  color,
  isBusy = false,
  heading,
  submitLabel = 'Guardar',
  onSubmit,
  onAutoSave,
  onCancel,
  onDelete,
  showDragHandle = false,
  focusDelay = 0,
  compactTitle = false,
}) {
  const isEdit = !!task
  const timezone = task?.timezone ?? DEVICE_TIMEZONE

  const hasCustomColor =
    typeof color === 'string' && color.trim().length > 0 && color !== 'var(--f7-theme-color)'
  const rgb = hasCustomColor && color.startsWith('#') ? hexToRgbString(color) : null
  const themeVars = hasCustomColor
    ? {
        '--f7-theme-color': color,
        '--f7-theme-color-shade': `color-mix(in srgb, ${color} 85%, black)`,
        '--f7-theme-color-tint': `color-mix(in srgb, ${color} 85%, white)`,
        ...(rgb ? { '--f7-theme-color-rgb': rgb } : {}),
      }
    : undefined

  const [title, setTitle] = useState('')
  const [selectedDays, setSelectedDays] = useState(new Set())
  const [time, setTime] = useState('08:00')
  const [selectedTagIds, setSelectedTagIds] = useState(new Set())
  const [assignedTo, setAssignedTo] = useState(null)
  const [isActive, setIsActive] = useState(true)
  const [titleTouched, setTitleTouched] = useState(false)
  const [daysTouched, setDaysTouched] = useState(false)
  const [timePickerOpened, setTimePickerOpened] = useState(false)
  const [memberSheetOpen, setMemberSheetOpen] = useState(false)
  const titleRef = useRef(null)
  const [portalRoot, setPortalRoot] = useState(() =>
    typeof document !== 'undefined' ? document.getElementById('framework7-root') : null
  )
  const autoSaveTimerRef = useRef(null)
  const pendingPayloadRef = useRef(null)
  const onAutoSaveRef = useRef(onAutoSave)

  useEffect(() => {
    onAutoSaveRef.current = onAutoSave
  }, [onAutoSave])

  useEffect(() => () => {
    clearTimeout(autoSaveTimerRef.current)
    if (pendingPayloadRef.current && onAutoSaveRef.current) {
      onAutoSaveRef.current(pendingPayloadRef.current)
    }
  }, [])

  useEffect(() => {
    if (!portalRoot && typeof document !== 'undefined') {
      setPortalRoot(document.getElementById('framework7-root'))
    }
  }, [portalRoot])

  useEffect(() => {
    setTitle(task?.title ?? '')
    setSelectedDays(new Set(task?.daysOfWeek ?? []))
    setTime(task?.time ?? '08:00')
    setSelectedTagIds(new Set(task?.tags ?? []))
    setAssignedTo(task?.assignedTo ?? null)
    setIsActive(task ? !task.isCompleted : true)
    setTitleTouched(false)
    setDaysTouched(false)

    if (!isEdit) {
      const timer = setTimeout(() => titleRef.current?.focus(), focusDelay)
      return () => clearTimeout(timer)
    }
    // Re-initialize only when a different task is loaded into the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id, task?.updatedAt])

  function toggleDay(dayValue) {
    const next = new Set(selectedDays)
    if (next.has(dayValue)) next.delete(dayValue)
    else next.add(dayValue)
    setSelectedDays(next)
    setDaysTouched(true)
    scheduleAutoSave({ daysOfWeek: sortDaysOfWeek([...next]) })
  }

  function toggleAllDays() {
    const everyDaySelected = WEEK_DAYS.every((day) => selectedDays.has(day.value))
    const next = everyDaySelected ? new Set() : new Set(WEEK_DAYS.map((day) => day.value))
    setSelectedDays(next)
    setDaysTouched(true)
    scheduleAutoSave({ daysOfWeek: sortDaysOfWeek([...next]) })
  }

  function toggleTag(tagId) {
    const next = new Set(selectedTagIds)
    if (next.has(tagId)) next.delete(tagId)
    else next.add(tagId)
    setSelectedTagIds(next)
    scheduleAutoSave({ tags: [...next].filter(Boolean) })
  }

  function handleAssigneeToggle(googleId) {
    const next = assignedTo === googleId ? null : googleId
    setAssignedTo(next)
    setMemberSheetOpen(false)
    scheduleAutoSave({ assignedTo: next || null })
  }

  const allDaysSelected = WEEK_DAYS.every((day) => selectedDays.has(day.value))
  const titleInvalid = titleTouched && title.trim().length === 0
  const daysInvalid = daysTouched && selectedDays.size === 0
  const assignedMember = members.find((m) => m.googleId === assignedTo)
  const orderedDays = sortDaysOfWeek([...selectedDays])
  const normalizedTime = time ? time.slice(0, 5) : ''
  const canSubmit =
    title.trim().length > 0 &&
    orderedDays.length > 0 &&
    normalizedTime.length > 0 &&
    timezone.trim().length > 0 &&
    !isBusy

  function buildAutoSavePayload(overrides = {}) {
    return {
      title: (overrides.title ?? title).trim(),
      daysOfWeek: overrides.daysOfWeek ?? orderedDays,
      time: overrides.time ?? normalizedTime,
      timezone: timezone.trim(),
      tags: overrides.tags ?? [...selectedTagIds].filter(Boolean),
      assignedTo: 'assignedTo' in overrides ? overrides.assignedTo : assignedTo || null,
      isCompleted: overrides.isCompleted ?? !isActive,
    }
  }

  function flushAutoSave() {
    clearTimeout(autoSaveTimerRef.current)
    const payload = pendingPayloadRef.current
    pendingPayloadRef.current = null
    if (!payload || !onAutoSaveRef.current) return
    if (!payload.title.trim() || payload.daysOfWeek.length === 0) {
      setTitleTouched(!payload.title.trim())
      setDaysTouched(payload.daysOfWeek.length === 0)
      return
    }
    onAutoSaveRef.current(payload)
  }

  function scheduleAutoSave(overrides = {}) {
    if (!isEdit || !onAutoSave) return
    pendingPayloadRef.current = buildAutoSavePayload(overrides)
    clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(flushAutoSave, 1000)
  }

  function handleSubmit() {
    if (!canSubmit) return
    onSubmit({
      title: title.trim(),
      daysOfWeek: orderedDays,
      time: normalizedTime,
      timezone: timezone.trim(),
      tags: [...selectedTagIds].filter(Boolean),
      assignedTo: assignedTo || null,
      ...(isEdit ? { isCompleted: !isActive } : {}),
    })
  }

  const memberSheet = (
    <Sheet
      opened={memberSheetOpen}
      onSheetClosed={() => setMemberSheetOpen(false)}
      className={styles.memberSheet}
      style={{ height: 'auto' }}
      swipeToClose
      backdrop
    >
      <PageContent style={{ padding: '16px 16px 32px', ...themeVars }}>
        <div className={styles.sectionLabel} style={{ padding: '0 0 12px' }}>Asignar a</div>
        <div className={styles.membersRow}>
          {members.map((member) => {
            const selected = assignedTo === member.googleId
            return (
              <button
                key={member.googleId}
                type="button"
                className={`${styles.memberChip}${selected ? ` ${styles.memberChipActive}` : ''}`}
                onClick={() => handleAssigneeToggle(member.googleId)}
                disabled={isBusy}
                data-testid={`recurrent-member-${member.googleId}`}
              >
                {member.picture ? (
                  <img src={member.picture} alt="" className={styles.memberAvatar} />
                ) : (
                  <CircleUser size={20} />
                )}
                {member.name}
              </button>
            )
          })}
        </div>
        {assignedTo && (
          <button
            type="button"
            className={styles.removeMemberBtn}
            onClick={() => handleAssigneeToggle(assignedTo)}
            disabled={isBusy}
            data-testid="recurrent-unassign"
          >
            Quitar asignación
          </button>
        )}
      </PageContent>
    </Sheet>
  )

  return (
    <>
      {showDragHandle && <div className={styles.dragHandle} />}

      {heading && (
        <div className={styles.headerRow}>
          <span className={styles.headerIcon} aria-hidden="true">
            <Repeat size={18} />
          </span>
          <p className={styles.headerTitle}>{heading}</p>
        </div>
      )}

      <div className={`${styles.titleRow}${compactTitle ? ` ${styles.titleRowCompact}` : ''}`}>
        <input
          ref={titleRef}
          type="text"
          className={`${styles.titleInput}${compactTitle ? ` ${styles.titleInputCompact}` : ''}`}
          placeholder="Título de la tarea"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setTitleTouched(true)
            scheduleAutoSave({ title: e.target.value })
          }}
          disabled={isBusy}
          data-testid="recurrent-title-input"
        />
      </div>

      {titleInvalid && (
        <p className={styles.titleError} data-testid="recurrent-title-error">
          El título es obligatorio.
        </p>
      )}

      <div className={styles.section}>
        <p className={styles.sectionLabel}>Se repite</p>
        <button
          type="button"
          className={`${styles.allDaysBtn}${allDaysSelected ? ` ${styles.allDaysBtnActive}` : ''}`}
          onClick={toggleAllDays}
          aria-pressed={allDaysSelected}
          disabled={isBusy}
          data-testid="recurrent-all-days"
        >
          <span className={styles.allDaysCheck} aria-hidden="true">
            {allDaysSelected ? '✓' : '+'}
          </span>
          Todos los días
        </button>
        <div className={styles.daysRow}>
          {WEEK_DAYS.map((day) => {
            const selected = selectedDays.has(day.value)
            return (
              <button
                key={day.value}
                type="button"
                className={`${styles.dayBtn}${selected ? ` ${styles.dayBtnActive}` : ''}`}
                onClick={() => toggleDay(day.value)}
                aria-pressed={selected}
                aria-label={day.label}
                disabled={isBusy}
                data-testid={`recurrent-day-${day.value}`}
              >
                {day.compact}
              </button>
            )
          })}
        </div>
        {selectedDays.size === 0 && (
          daysInvalid ? (
            <p className={styles.daysError} data-testid="recurrent-days-error">
              Al menos una opción debe ser seleccionada
            </p>
          ) : (
            <p className={styles.helperText}>Selecciona al menos un día.</p>
          )
        )}
      </div>

      <div className={styles.section}>
        <p className={styles.sectionLabel}>Hora</p>
        <button
          type="button"
          className={styles.timeTrigger}
          onClick={() => setTimePickerOpened(true)}
          disabled={isBusy}
          aria-haspopup="dialog"
          aria-label={`Hora: ${time}`}
          data-testid="recurrent-time-input"
        >
          <Repeat size={16} className={styles.timeTriggerIcon} aria-hidden="true" />
          <span>{time}</span>
        </button>
      </div>

      {notebookTags.length > 0 && (
        <div className={styles.section}>
          <p className={styles.sectionLabel}>Etiquetas</p>
          <div className={styles.tagsRow}>
            {notebookTags.map((tag) => {
              const tagId = tag.id ?? tag._id
              const selected = selectedTagIds.has(tagId)
              return (
                <span
                  key={tagId}
                  className={styles.tagChipInline}
                  style={selected ? { outline: '2px solid var(--f7-theme-color)', outlineOffset: '1px' } : undefined}
                  onClick={() => !isBusy && toggleTag(tagId)}
                  data-testid={`recurrent-tag-${tagId}`}
                >
                  <TagChip
                    tag={tag}
                    color={selected ? color : 'var(--f7-list-item-subtitle-text-color)'}
                  />
                </span>
              )
            })}
          </div>
        </div>
      )}

      {members.length > 0 && (
        <div className={styles.section}>
          <p className={styles.sectionLabel}>Asignado a</p>
          <div className={styles.tagsRow}>
            {assignedTo ? (
              <button
                type="button"
                className={styles.memberChip}
                onClick={() => setMemberSheetOpen(true)}
                disabled={isBusy}
                data-testid="recurrent-assigned-chip"
              >
                {assignedMember?.picture ? (
                  <img src={assignedMember.picture} alt="" className={styles.memberAvatar} />
                ) : (
                  <CircleUser size={20} />
                )}
                {assignedMember?.name ?? assignedTo}
              </button>
            ) : (
              <button
                type="button"
                className={styles.addAssigneeBtn}
                onClick={() => setMemberSheetOpen(true)}
                disabled={isBusy}
                data-testid="recurrent-assign-btn"
              >
                <CircleUser size={16} />
                Asignar persona
              </button>
            )}
          </div>
        </div>
      )}

      {isEdit && (
        <div className={styles.section}>
          <button
            type="button"
            className={styles.activeRow}
            onClick={() => {
              if (isBusy) return
              const next = !isActive
              setIsActive(next)
              scheduleAutoSave({ isCompleted: !next })
            }}
            aria-pressed={isActive}
            disabled={isBusy}
            data-testid="recurrent-active-toggle"
          >
            <span className={styles.activeTextWrap}>
              <span className={styles.activeTitle}>Serie activa</span>
              <span className={styles.activeHint}>
                Si la desactivas, dejará de generar nuevas tareas.
              </span>
            </span>
            <span className={`${styles.switch}${isActive ? ` ${styles.switchOn}` : ''}`} aria-hidden="true">
              <span className={styles.switchThumb} />
            </span>
          </button>
        </div>
      )}

      {!isEdit && (
        <Block className={styles.submitSection}>
          <div className={styles.submitRow}>
            <Button
              large
              outline
              disabled={isBusy}
              onClick={onCancel}
              className={styles.submitBtnSecondary}
            >
              Cancelar
            </Button>
            <Button
              large
              fill
              disabled={!canSubmit}
              onClick={handleSubmit}
              className={styles.submitBtn}
              data-testid="recurrent-submit"
            >
              {isBusy ? 'Guardando...' : submitLabel}
            </Button>
          </div>
        </Block>
      )}

      {isEdit && onDelete && (
        <Block className={styles.submitSection}>
          <Button
            large
            clear
            color="red"
            disabled={isBusy}
            onClick={() => {
              clearTimeout(autoSaveTimerRef.current)
              pendingPayloadRef.current = null
              onDelete()
            }}
            className={styles.deleteBtn}
            data-testid="recurrent-delete"
          >
            <Trash2 size={16} style={{ marginRight: 6 }} />
            Eliminar tarea recurrente
          </Button>
        </Block>
      )}

      <TimePicker
        opened={timePickerOpened}
        value={time}
        title="Seleccionar hora"
        onCancel={() => setTimePickerOpened(false)}
        onConfirm={(nextTime) => {
          const normalized = nextTime.slice(0, 5)
          setTime(normalized)
          setTimePickerOpened(false)
          scheduleAutoSave({ time: normalized })
          flushAutoSave()
        }}
      />

      {members.length > 0 &&
        (portalRoot ? createPortal(memberSheet, portalRoot) : memberSheet)}
    </>
  )
}
