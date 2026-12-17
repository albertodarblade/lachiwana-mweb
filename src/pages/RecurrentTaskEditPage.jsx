import React, { useState } from 'react'
import {
  Page, Navbar, NavLeft, NavTitle, PageContent, Preloader, Block, Button, f7,
} from 'framework7-react'
import { useRecurrentTask } from '../hooks/useRecurrentTask'
import { useNotebook } from '../hooks/useNotebook'
import { useUsers } from '../hooks/useUsers'
import { useUpdateRecurrentTask } from '../hooks/useUpdateRecurrentTask'
import { useDeleteRecurrentTask } from '../hooks/useDeleteRecurrentTask'
import RecurrentTaskForm from '../components/tasks/RecurrentTaskForm'
import { navigateBack } from '../utils/f7navigate'
import styles from './RecurrentTaskEditPage.module.css'

function hexToRgbString(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return null
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`
}

export default function RecurrentTaskEditPage({ f7route }) {
  const notebookId = f7route?.params?.notebookId
  const recurrentTaskId = f7route?.params?.recurrentTaskId

  const [deleted, setDeleted] = useState(false)
  const {
    data: task, isLoading, isFetching, isError, fetchStatus, refetch,
  } = useRecurrentTask(notebookId, recurrentTaskId, { enabled: !deleted })
  const { data: notebook } = useNotebook(notebookId)
  const { data: usersData } = useUsers()
  const allUsers = usersData?.data ?? []
  const memberIds = [notebook?.owner, ...(notebook?.users ?? [])].filter(Boolean)
  const members = allUsers.filter((u) => memberIds.includes(u.googleId))
  const notebookTags = notebook?.tags ?? []

  const { mutate: updateRecurrentTask } = useUpdateRecurrentTask(notebookId)
  const { mutate: deleteRecurrentTask, isPending: isDeleting } = useDeleteRecurrentTask(notebookId)
  const isBusy = isDeleting

  const themeColor = notebook?.color ?? 'var(--f7-theme-color)'
  const rgb = typeof themeColor === 'string' && themeColor.startsWith('#')
    ? hexToRgbString(themeColor)
    : null
  const themeVars = {
    '--f7-theme-color': themeColor,
    '--f7-theme-color-shade': `color-mix(in srgb, ${themeColor} 85%, black)`,
    '--f7-theme-color-tint': `color-mix(in srgb, ${themeColor} 85%, white)`,
    ...(rgb ? { '--f7-theme-color-rgb': rgb } : {}),
  }

  function handleAutoSave(payload) {
    updateRecurrentTask(
      { recurrentTaskId, ...payload },
      {
        onError: () => {
          f7.toast.create({
            text: 'No se pudo guardar. Intenta de nuevo.',
            closeTimeout: 2500,
            position: 'top',
          }).open()
        },
      },
    )
  }

  function handleDelete() {
    f7.dialog.confirm(
      'Se eliminará esta serie y todas las tareas que haya generado. Esta acción no se puede deshacer.',
      'Eliminar tarea recurrente',
      () => {
        deleteRecurrentTask(recurrentTaskId, {
          onSuccess: () => {
            setDeleted(true)
            f7.toast.create({
              text: 'Tarea recurrente eliminada',
              closeTimeout: 2000,
              position: 'top',
            }).open()
            navigateBack()
          },
        })
      },
    )
  }

  return (
    <Page style={themeVars}>
      <Navbar>
        <NavLeft backLink="Atrás" backLinkForce />
        <NavTitle>Editar tarea recurrente</NavTitle>
      </Navbar>

      {isError && !task && (
        <Block className={styles.errorBlock}>
          <p className={styles.errorText}>No se pudo cargar la tarea recurrente.</p>
          <span className={styles.retryLink} onClick={() => refetch()}>Reintentar</span>
        </Block>
      )}

      {fetchStatus === 'paused' && !task && (
        <Block className={styles.errorBlock}>
          <p className={styles.errorText}>Sin conexión — no hay datos guardados.</p>
        </Block>
      )}

      {(isLoading || isFetching) && !task && fetchStatus !== 'paused' && !isError && (
        <div className={styles.loadingBackdrop}>
          <Preloader size={44} />
        </div>
      )}

      {task && (
        <PageContent className={styles.pageContent}>
          <RecurrentTaskForm
            task={task}
            members={members}
            notebookTags={notebookTags}
            color={notebook?.color}
            isBusy={isBusy}
            onSubmit={handleAutoSave}
            onAutoSave={handleAutoSave}
            onDelete={handleDelete}
            compactTitle
          />
        </PageContent>
      )}
    </Page>
  )
}
