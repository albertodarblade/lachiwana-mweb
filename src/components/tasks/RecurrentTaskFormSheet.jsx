import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Sheet, PageContent, f7 } from 'framework7-react'
import { useCreateRecurrentTask } from '../../hooks/useCreateRecurrentTask'
import RecurrentTaskForm from './RecurrentTaskForm'
import styles from './RecurrentTaskForm.module.css'

function hexToRgbString(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return null
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`
}

export default function RecurrentTaskFormSheet({
  opened,
  notebookId,
  members = [],
  notebookTags = [],
  color,
  onClose,
  onSuccess,
}) {
  const hasCustomColor =
    typeof color === 'string' &&
    color.trim().length > 0 &&
    color !== 'var(--f7-theme-color)'
  const rgb =
    hasCustomColor && color.startsWith('#') ? hexToRgbString(color) : null
  const themeVars = hasCustomColor
    ? {
        '--f7-theme-color': color,
        '--f7-theme-color-shade': `color-mix(in srgb, ${color} 85%, black)`,
        '--f7-theme-color-tint': `color-mix(in srgb, ${color} 85%, white)`,
        ...(rgb ? { '--f7-theme-color-rgb': rgb } : {}),
      }
    : undefined

  // Same portal workaround used by TaskFormSheet: Framework7 moves the Sheet
  // DOM node to #framework7-root when opened, so rendering it through a portal
  // keeps React's expected parent in sync.
  const [portalRoot, setPortalRoot] = useState(() =>
    typeof document !== 'undefined' ? document.getElementById('framework7-root') : null
  )

  useEffect(() => {
    if (!portalRoot) setPortalRoot(document.getElementById('framework7-root'))
  }, [portalRoot])

  const { mutate: createRecurrentTask, isPending } = useCreateRecurrentTask(notebookId)

  function handleSubmit(payload) {
    createRecurrentTask(payload, {
      onSuccess: () => {
        f7.toast.create({
          text: 'Tarea recurrente creada',
          closeTimeout: 2000,
          position: 'top',
        }).open()
        onSuccess()
      },
    })
  }

  const sheetEl = (
    <Sheet
      opened={opened}
      onSheetClosed={onClose}
      backdrop
      className={styles.fullScreenSheet}
      style={{ height: '100%', borderRadius: 0 }}
    >
      <PageContent className={`${styles.pageContent} ${styles.fullScreenContent}`} style={themeVars}>
        <RecurrentTaskForm
          members={members}
          notebookTags={notebookTags}
          color={color}
          isBusy={isPending}
          heading="Nueva tarea recurrente"
          submitLabel="Crear tarea recurrente"
          onSubmit={handleSubmit}
          onCancel={onClose}
          focusDelay={350}
        />
      </PageContent>
    </Sheet>
  )

  return portalRoot ? createPortal(sheetEl, portalRoot) : sheetEl
}
