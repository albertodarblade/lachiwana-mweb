import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  Page, Navbar, NavLeft, NavTitle,
  Block, Preloader, Fab, Icon,
} from 'framework7-react'
import { CheckSquare, ChevronDown, ChevronRight, Repeat } from 'lucide-react'
import { LUCIDE_ICONS } from '../components/IconSelector/lucideIcons'
import { useNotebook } from '../hooks/useNotebook'
import { useTasks } from '../hooks/useTasks'
import { useUpdateTask } from '../hooks/useUpdateTask'
import { useUsers } from '../hooks/useUsers'
import { useRecurrentOccurrences } from '../hooks/useRecurrentOccurrences'
import { useCompleteRecurrentOccurrence } from '../hooks/useCompleteRecurrentOccurrence'
import { useUncompleteRecurrentOccurrence } from '../hooks/useUncompleteRecurrentOccurrence'
import TaskCard from '../components/tasks/TaskCard'
import TaskEmptyState from '../components/tasks/TaskEmptyState'
import TaskFormSheet from '../components/tasks/TaskFormSheet'
import RecurrentTasksTab from '../components/tasks/RecurrentTasksTab'
import NavigationBar from '../components/lab/NavigationBar/NavigationBar'
import { navigate, navigateBack } from '../utils/f7navigate'
import styles from './NotebookTasksPage.module.css'

const lucideMap = Object.fromEntries(LUCIDE_ICONS.map(({ name, Icon }) => [name, Icon]))

const NAV_ITEMS = [
  { id: 'tasks', label: 'Tareas', icon: <CheckSquare size={24} /> },
  { id: 'recurrent', label: 'Recurrentes', icon: <Repeat size={24} /> },
]

const RECURRENT_TAB_QUERY = 'recurrent-tasks'

function tabFromQuery(query) {
  return query?.activeTab === RECURRENT_TAB_QUERY ? 'recurrent' : 'tasks'
}

export default function NotebookTasksPage({ f7route, f7router }) {
  const id = f7route?.params?.id
  const queryTab = f7route?.query?.activeTab
  const [activeTab, setActiveTab] = useState(() => tabFromQuery({ activeTab: queryTab }))
  const { data: notebook, isLoading, isPending, isError, fetchStatus } = useNotebook(id)
  const [isSheetOpen, setIsSheetOpen] = useState(false)

  const { data: allTasks = [], isLoading: tasksLoading, fetchStatus: tasksFetchStatus } = useTasks(id, { excludeRecurrent: true })
  const {
    data: occurrences = [],
    isLoading: occurrencesLoading,
    fetchStatus: occurrencesFetchStatus,
  } = useRecurrentOccurrences(id)
  const { mutate: updateTask } = useUpdateTask(id)
  const { mutate: completeOccurrence } = useCompleteRecurrentOccurrence(id)
  const { mutate: uncompleteOccurrence } = useUncompleteRecurrentOccurrence(id)

  const [transitions, setTransitions] = useState({})
  const timersRef = useRef({})
  const [completedOpen, setCompletedOpen] = useState(false)
  const pendingOccurrencesRef = useRef(new Set())
  const [pendingOccurrenceIds, setPendingOccurrenceIds] = useState([])

  useEffect(() => {
    setActiveTab(tabFromQuery({ activeTab: queryTab }))
  }, [queryTab])

  const handleToggleComplete = useCallback((taskId, nextCompleted) => {
    const task = allTasks.find((t) => t.id === taskId)
    const isChild = task?.parentTaskId

    if (isChild) {
      updateTask({ taskId, isCompleted: nextCompleted })
      return
    }

    const phase1 = { [taskId]: 'exit' }
    setTransitions((prev) => ({ ...prev, ...phase1 }))

    if (timersRef.current[taskId]) clearTimeout(timersRef.current[taskId])
    timersRef.current[taskId] = setTimeout(() => {
      setTransitions((prev) => {
        const next = { ...prev }
        next[taskId] = 'enter'
        return next
      })

      timersRef.current[taskId] = setTimeout(() => {
        setTransitions((prev) => {
          const next = { ...prev }
          delete next[taskId]
          return next
        })
        delete timersRef.current[taskId]
      }, 300)
    }, 300)

    setTimeout(() => {
      updateTask({ taskId, isCompleted: nextCompleted })
      if (nextCompleted) {
        const descendantIds = getDescendantIds(taskId)
        descendantIds.forEach((childId) => {
          updateTask({ taskId: childId, isCompleted: true })
        })
      }
    }, 300)
  }, [allTasks, updateTask])

  const { data: usersData } = useUsers()
  const allUsers = usersData?.data ?? []
  const memberIds = [notebook?.owner, ...(notebook?.users ?? [])].filter(Boolean)
  const members = allUsers.filter((u) => memberIds.includes(u.googleId))

  const notebookTags = notebook?.tags ?? []

  const { rootTasks, completedTasks, childrenMap } = useMemo(() => {
    const map = {}
    allTasks.forEach((t) => {
      if (t.parentTaskId) {
        if (!map[t.parentTaskId]) map[t.parentTaskId] = []
        map[t.parentTaskId].push(t)
      }
    })
    const root = allTasks.filter((t) => !t.parentTaskId && !t.isCompleted)
    const completed = allTasks.filter((t) => !t.parentTaskId && t.isCompleted)
    return { rootTasks: root, completedTasks: completed, childrenMap: map }
  }, [allTasks])

  const { pendingOccurrences, completedOccurrences } = useMemo(() => {
    const pending = []
    const completed = []
    occurrences.forEach((occurrence) => {
      if (occurrence.completed) completed.push(occurrence)
      else pending.push(occurrence)
    })
    pending.sort(
      (a, b) =>
        new Date(a.scheduledFor) - new Date(b.scheduledFor) ||
        (a.title ?? '').localeCompare(b.title ?? ''),
    )
    completed.sort((a, b) => new Date(b.scheduledFor) - new Date(a.scheduledFor))
    return { pendingOccurrences: pending, completedOccurrences: completed }
  }, [occurrences])

  function getDescendantIds(parentId) {
    const ids = []
    const queue = [parentId]
    while (queue.length > 0) {
      const current = queue.shift()
      allTasks.forEach((t) => {
        if (t.parentTaskId === current && !t.isCompleted) {
          ids.push(t.id)
          queue.push(t.id)
        }
      })
    }
    return ids
  }



  if (isPending && fetchStatus === 'paused') {
    return (
      <Page>
        <Navbar title="Cuaderno" backLink="Atrás" backLinkUrl="/" backLinkForce />
        <Block className={styles.loadingBlock}>
          <p>Sin conexión — no hay datos guardados.</p>
        </Block>
      </Page>
    )
  }

  if (isLoading) {
    return (
      <Page>
        <Navbar title="Cuaderno" backLink="Atrás" backLinkUrl="/" backLinkForce />
        <Block className={styles.loadingBlock}>
          <Preloader size={44} />
        </Block>
      </Page>
    )
  }

  if (isError || !notebook) {
    return (
      <Page>
        <Navbar title="Cuaderno" backLink="Atrás" backLinkUrl="/" backLinkForce />
        <Block className={styles.errorBlock}>
          <p className={styles.notFoundText}>Cuaderno no encontrado.</p>
          <span className={styles.backLink} onClick={() => navigateBack()}>
            Volver al inicio
          </span>
        </Block>
      </Page>
    )
  }

  const navbarColor = notebook.color ?? 'var(--f7-theme-color)'
  const activeCount = rootTasks.length + pendingOccurrences.length
  const completedCount = completedTasks.length + completedOccurrences.length
  const isEmpty = activeCount === 0 && completedCount === 0
  const occurrencesAreLoading = occurrencesLoading && occurrencesFetchStatus !== 'paused'
  const isListLoading = (tasksLoading && tasksFetchStatus !== 'paused') || occurrencesAreLoading

  function handleToggleOccurrence(occurrence, nextCompleted) {
    const key = `${occurrence.recurrentTaskId}:${occurrence.occurrenceDate}`
    if (pendingOccurrencesRef.current.has(key)) return

    pendingOccurrencesRef.current.add(key)
    setPendingOccurrenceIds((prev) => [...prev, key])

    const variables = {
      recurrentTaskId: occurrence.recurrentTaskId,
      occurrenceDate: occurrence.occurrenceDate,
    }
    const toggle = nextCompleted ? completeOccurrence : uncompleteOccurrence
    toggle(variables, {
      onSettled: () => {
        pendingOccurrencesRef.current.delete(key)
        setPendingOccurrenceIds((prev) => prev.filter((id) => id !== key))
      },
    })
  }

  function renderOccurrenceCard(occurrence) {
    const key = `${occurrence.recurrentTaskId}:${occurrence.occurrenceDate}`
    const task = {
      id: occurrence.taskId ?? `recurrence-${occurrence.recurrentTaskId}`,
      title: occurrence.title,
      isCompleted: occurrence.completed,
      tags: occurrence.tags ?? [],
      assignedTo: occurrence.assignedTo,
      attachments: [],
      _pending: pendingOccurrenceIds.includes(key),
    }

    return (
      <TaskCard
        key={key}
        task={task}
        tags={notebookTags}
        members={members}
        onToggleComplete={(_taskId, nextCompleted) => handleToggleOccurrence(occurrence, nextCompleted)}
        notebookId={occurrence.completed && occurrence.taskId ? id : null}
        scheduleLabel={occurrence.time}
        color={navbarColor}
      />
    )
  }

  function renderTaskGroup(tasks, depth = 0) {
    return tasks.map((task) => (
      <React.Fragment key={task.id}>
        <TaskCard
          task={task}
          tags={notebookTags}
          members={members}
          onToggleComplete={handleToggleComplete}
          depth={depth}
          className={depth > 0 ? styles.childTask : undefined}
          exiting={transitions[task.id] === 'exit'}
          entering={transitions[task.id] === 'enter'}
          notebookId={id}
          color={navbarColor}
        />
        {childrenMap[task.id]?.length > 0 && renderTaskGroup(childrenMap[task.id], depth + 1)}
      </React.Fragment>
    ))
  }

  return (
    <Page>
      <Navbar>
        <NavLeft backLink="Atrás" backLinkUrl="/" backLinkForce />
        <NavTitle>
          <div
            className={styles.navTitleInner}
            onClick={() => navigate(`/notebooks/${id}/edit`)}
            data-testid="tasks-notebook-edit"
          >
            <div
              className={styles.iconContainer}
              style={{ '--icon-color': navbarColor }}
            >
              {(() => { const Icon = notebook.iconName ? (lucideMap[notebook.iconName] ?? CheckSquare) : CheckSquare; return <Icon size={20} className={styles.navIcon} /> })()}
            </div>
            <span className={styles.navTitleText}>{notebook.title}</span>
          </div>
        </NavTitle>
      </Navbar>

      {activeTab === 'tasks' && (
        <>
          {isListLoading && (
            <Block className={styles.loadingBlock}>
              <Preloader size={44} />
            </Block>
          )}

          {!isListLoading && isEmpty && <TaskEmptyState />}

          {!isListLoading && !isEmpty && (
            <div className={styles.list}>
              {activeCount > 0 && (
                <>
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionTitle}>Tareas</span>
                    <span className={styles.sectionCount}>{activeCount}</span>
                  </div>
                  {pendingOccurrences.map(renderOccurrenceCard)}
                  {renderTaskGroup(rootTasks)}
                </>
              )}

              {completedCount > 0 && (
                <>
                  <div
                    className={`${styles.sectionHeader} ${styles.sectionHeaderClickable}`}
                    onClick={() => setCompletedOpen((v) => !v)}
                    data-testid="completed-tasks-toggle"
                  >
                    {completedOpen ? (
                      <ChevronDown size={16} className={styles.sectionChevron} />
                    ) : (
                      <ChevronRight size={16} className={styles.sectionChevron} />
                    )}
                    <span className={styles.sectionTitle}>Tareas completadas</span>
                    <span className={styles.sectionCount}>{completedCount}</span>
                  </div>
                  {completedOpen && completedOccurrences.map(renderOccurrenceCard)}
                  {completedOpen && renderTaskGroup(completedTasks)}
                </>
              )}
            </div>
          )}

          <Fab
            position="right-bottom"
            text="Nueva Tarea"
            onClick={() => setIsSheetOpen(true)}
            data-testid="task-create-fab"
            className={styles.fixedFab}
            style={{
              bottom: 'calc(80px + env(safe-area-inset-bottom, 0px) + 16px)',
              '--f7-fab-bg-color': navbarColor,
              '--f7-fab-pressed-bg-color': navbarColor,
              '--f7-fab-text-color': '#fff',
              '--f7-glass-shadow-fab': '0 2px 8px rgba(0,0,0,0.28)',
              '--f7-touch-ripple-color': 'rgba(255,255,255,0.25)',
            }}
          >
            <Icon ios="f7:plus" md="material:add" />
          </Fab>

          <TaskFormSheet
            opened={isSheetOpen}
            notebookId={id}
            notebookOwner={notebook.owner}
            notebookMembers={notebook.users ?? []}
            notebookTags={notebook.tags ?? []}
            color={notebook.color}
            onClose={() => setIsSheetOpen(false)}
            onSuccess={() => setIsSheetOpen(false)}
          />
        </>
      )}

      {activeTab === 'recurrent' && (
        <RecurrentTasksTab
          notebookId={id}
          members={members}
          notebookTags={notebookTags}
          color={navbarColor}
        />
      )}

      <NavigationBar
        items={NAV_ITEMS}
        activeId={activeTab}
        onSelect={(nextTab) => {
          if (nextTab === activeTab) return
          setActiveTab(nextTab)
          const query = nextTab === 'recurrent' ? `?activeTab=${RECURRENT_TAB_QUERY}` : ''
          const url = `/notebooks/${id}/tasks${query}`
          if (f7router?.updateCurrentUrl) f7router.updateCurrentUrl(url)
          else navigate(url, { reloadCurrent: true, animate: false })
        }}
        fixed="bottom"
        ariaLabel="Navegación de tareas"
        style={{
          '--nb-container': `color-mix(in srgb, ${navbarColor} 8%, var(--f7-page-bg-color))`,
          '--nb-indicator': `color-mix(in srgb, ${navbarColor} 18%, transparent)`,
          '--nb-on-secondary-container': navbarColor,
        }}
      />
    </Page>
  )
}
