import React, { useMemo, useState } from 'react'
import { Block, Preloader, Fab, Icon, f7 } from 'framework7-react'
import { ChevronDown, ChevronRight, Repeat } from 'lucide-react'
import { useRecurrentTasks } from '../../hooks/useRecurrentTasks'
import { useDeleteRecurrentTask } from '../../hooks/useDeleteRecurrentTask'
import RecurrentTaskCard from './RecurrentTaskCard'
import RecurrentTaskFormSheet from './RecurrentTaskFormSheet'
import { navigate } from '../../utils/f7navigate'
import styles from './RecurrentTasksTab.module.css'

const FAB_STYLE = {
  bottom: 'calc(80px + env(safe-area-inset-bottom, 0px) + 16px)',
  '--f7-fab-text-color': '#fff',
  '--f7-glass-shadow-fab': '0 2px 8px rgba(0,0,0,0.28)',
  '--f7-touch-ripple-color': 'rgba(255,255,255,0.25)',
}

export default function RecurrentTasksTab({
  notebookId,
  members = [],
  notebookTags = [],
  color,
}) {
  const { data: recurrentTasks = [], isLoading, isError, fetchStatus, refetch } =
    useRecurrentTasks(notebookId)
  const { mutate: deleteRecurrentTask } = useDeleteRecurrentTask(notebookId)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [closedOpen, setClosedOpen] = useState(false)

  const { activeTasks, closedTasks } = useMemo(() => {
    const active = []
    const closed = []

    recurrentTasks.forEach((task) => {
      if (task.isCompleted) closed.push(task)
      else active.push(task)
    })

    active.sort(
      (a, b) =>
        (a.time ?? '').localeCompare(b.time ?? '') ||
        (a.title ?? '').localeCompare(b.title ?? ''),
    )
    closed.sort(
      (a, b) => new Date(b.updatedAt ?? 0) - new Date(a.updatedAt ?? 0),
    )

    return { activeTasks: active, closedTasks: closed }
  }, [recurrentTasks])

  function openCreate() {
    setIsFormOpen(true)
  }

  function openEdit(task) {
    navigate(`/notebooks/${notebookId}/recurrent-tasks/${task.id}`)
  }

  function handleDelete(task) {
    f7.dialog.confirm(
      `¿Eliminar "${task.title}"? Se eliminará esta serie y todas las tareas que haya generado. Esta acción no se puede deshacer.`,
      'Eliminar tarea recurrente',
      () => {
        deleteRecurrentTask(task.id, {
          onSuccess: () => {
            f7.toast.create({
              text: 'Tarea recurrente eliminada',
              closeTimeout: 2000,
              position: 'top',
            }).open()
          },
        })
      },
    )
  }

  let content

  if (isLoading && fetchStatus === 'paused') {
    content = (
      <Block className={styles.centered}>
        <p className={styles.errorText}>Sin conexión — no hay datos guardados.</p>
      </Block>
    )
  } else if (isLoading) {
    content = (
      <Block className={styles.centered}>
        <Preloader size={44} />
      </Block>
    )
  } else if (isError) {
    content = (
      <Block className={styles.centered}>
        <p className={styles.errorText}>No se pudieron cargar las tareas recurrentes.</p>
        <span className={styles.retryLink} onClick={() => refetch()}>
          Reintentar
        </span>
      </Block>
    )
  } else if (recurrentTasks.length === 0) {
    content = (
      <div className={styles.emptyState}>
        <Repeat size={48} className={styles.emptyIcon} />
        <p className={styles.emptyText}>
          Aún no hay tareas recurrentes. ¡Crea la primera!
        </p>
      </div>
    )
  } else {
    content = (
      <div className={styles.list}>
        {activeTasks.length > 0 && (
          <>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionTitle}>Tareas recurrentes</span>
              <span className={styles.sectionCount}>{activeTasks.length}</span>
            </div>
            {activeTasks.map((task) => (
              <RecurrentTaskCard
                key={task.id}
                task={task}
                tags={notebookTags}
                members={members}
                color={color}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </>
        )}

        {closedTasks.length > 0 && (
          <>
            <div
              className={`${styles.sectionHeader} ${styles.sectionHeaderClickable}`}
              onClick={() => setClosedOpen((v) => !v)}
              data-testid="closed-recurrent-tasks-toggle"
            >
              {closedOpen ? (
                <ChevronDown size={16} className={styles.sectionChevron} />
              ) : (
                <ChevronRight size={16} className={styles.sectionChevron} />
              )}
              <span className={styles.sectionTitle}>Series cerradas</span>
              <span className={styles.sectionCount}>{closedTasks.length}</span>
            </div>
            {closedOpen &&
              closedTasks.map((task) => (
                <RecurrentTaskCard
                  key={task.id}
                  task={task}
                  tags={notebookTags}
                  members={members}
                  color={color}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
          </>
        )}
      </div>
    )
  }

  return (
    <>
      {content}

      <Fab
        position="right-bottom"
        text="Nueva Recurrente"
        onClick={openCreate}
        data-testid="recurrent-task-create-fab"
        className={styles.fixedFab}
        style={{
          ...FAB_STYLE,
          '--f7-fab-bg-color': color ?? 'var(--f7-theme-color)',
          '--f7-fab-pressed-bg-color': color ?? 'var(--f7-theme-color)',
        }}
      >
        <Icon ios="f7:plus" md="material:add" />
      </Fab>

      <RecurrentTaskFormSheet
        opened={isFormOpen}
        notebookId={notebookId}
        members={members}
        notebookTags={notebookTags}
        color={color}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => setIsFormOpen(false)}
      />
    </>
  )
}
