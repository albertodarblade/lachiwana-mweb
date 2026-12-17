// Shared helpers for recurrent task schedules.
// Values must match the backend DayOfWeek enum.

export const WEEK_DAYS = [
  { value: 'monday', short: 'L', compact: 'Lun', label: 'Lunes' },
  { value: 'tuesday', short: 'M', compact: 'Mar', label: 'Martes' },
  { value: 'wednesday', short: 'X', compact: 'Mié', label: 'Miércoles' },
  { value: 'thursday', short: 'J', compact: 'Jue', label: 'Jueves' },
  { value: 'friday', short: 'V', compact: 'Vie', label: 'Viernes' },
  { value: 'saturday', short: 'S', compact: 'Sáb', label: 'Sábado' },
  { value: 'sunday', short: 'D', compact: 'Dom', label: 'Domingo' },
]

const WEEKDAY_VALUES = WEEK_DAYS.slice(0, 5).map((day) => day.value)

export function sortDaysOfWeek(days = []) {
  const selected = new Set(days)
  return WEEK_DAYS.filter((day) => selected.has(day.value)).map((day) => day.value)
}

export function formatDaysOfWeek(days = []) {
  const selected = new Set(days)
  const ordered = WEEK_DAYS.filter((day) => selected.has(day.value))

  if (ordered.length === 0) return ''
  if (ordered.length === WEEK_DAYS.length) return 'Todos los días'
  if (ordered.length === WEEKDAY_VALUES.length && WEEKDAY_VALUES.every((day) => selected.has(day))) {
    return 'Lun a Vie'
  }
  if (ordered.length === 2 && selected.has('saturday') && selected.has('sunday')) {
    return 'Fines de semana'
  }

  return ordered.map((day) => day.compact).join(', ')
}

export function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}
