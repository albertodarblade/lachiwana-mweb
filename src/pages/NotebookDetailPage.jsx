import React, { useState, useEffect } from 'react'
import {
  Page, Navbar, NavLeft, NavTitle, NavRight,
  Block, Preloader, Fab, FabButtons, FabButton, FabBackdrop,
  Icon, Link, Badge, f7,
} from 'framework7-react'
import { Book, Search, FileText, Zap } from 'lucide-react'
import { LUCIDE_ICONS } from '../components/IconSelector/lucideIcons'
import { useNotebook } from '../hooks/useNotebook'
import { useNotes } from '../hooks/useNotes'
import queryClient from '../queryClient'
import NoteCard from '../components/notes/NoteCard'
import NoteEmptyState from '../components/notes/NoteEmptyState'
import NoteFilterPanel from '../components/notes/NoteFilterPanel'
import { navigate, navigateBack } from '../utils/f7navigate'
import styles from './NotebookDetailPage.module.css'

const lucideMap = Object.fromEntries(LUCIDE_ICONS.map(({ name, Icon }) => [name, Icon]))

export default function NotebookDetailPage({ f7route }) {
  const id = f7route?.params?.id
  const routePath = f7route?.path ?? ''
  const { data: notebook, isLoading, isPending, isError, fetchStatus } = useNotebook(id)

  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false)
  const [filters, setFilters] = useState({ content: '', tagIds: new Set() })
  const [dismissNotebookError, setDismissNotebookError] = useState(false)
  const [dismissNotesError, setDismissNotesError] = useState(false)

  const activeFilterCount =
    (filters.content ? 1 : 0) +
    filters.tagIds.size

  const queryParams = {
    ...(filters.content ? { content: filters.content } : {}),
    ...(filters.tagIds.size ? { tags: [...filters.tagIds] } : {}),
  }

  const { data: notes = [], isPending: notesLoading, isError: notesError, fetchStatus: notesFetchStatus } = useNotes(id, queryParams)

  const notebookTags = notebook?.tags ?? []

  useEffect(() => {
    if (notesLoading || activeFilterCount === 0) return
    const message = notes.length > 0
      ? `Se ${notes.length === 1 ? 'encontró' : 'encontraron'} ${notes.length} ${notes.length === 1 ? 'nota' : 'notas'} con ese criterio.`
      : 'No se encontraron notas con ese criterio.'
    f7.toast.create({ text: message, position: 'center', closeTimeout: 2500 }).open()
  }, [notesLoading, activeFilterCount, notes.length])

  // Fallback redirect for direct /notebooks/:id access (bookmarks, external links).
  // Use window.location instead of f7route.path: f7route is frozen at mount and
  // does not see query changes or a later navigation back to /tasks. If this
  // page stays mounted and the effect re-runs, it must not redirect again.
  useEffect(() => {
    if (!notebook) return
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : routePath
    const onTypedRoute =
      /\/(notes|transactions|tasks)(\/|$)/.test(currentPath) ||
      routePath.endsWith('/notes') ||
      routePath.endsWith('/transactions') ||
      routePath.endsWith('/tasks')
    if (onTypedRoute) return

    // Preserve any active tab query so returning from an edit page keeps it.
    const query = typeof window !== 'undefined' ? window.location.search : ''
    const suffix = notebook.type === 'transactions' ? 'transactions'
      : notebook.type === 'tasks' ? 'tasks'
        : 'notes'
    navigate(`/notebooks/${id}/${suffix}${query}`, { reloadCurrent: true })
  }, [notebook, id, routePath])

  if (isPending && fetchStatus === 'paused') {
    return (
      <Page>
        <Navbar title="Cuaderno" backLink="Atrás" backLinkUrl="/" backLinkForce/>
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

  if (isError && !notebook) {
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

  function handlePageAfterIn() {
    queryClient.invalidateQueries({ queryKey: ['notes', id] })
  }

  return (
    <Page onPageAfterIn={handlePageAfterIn}>
      <Navbar>
        <NavLeft backLink="Atrás" backLinkUrl="/" backLinkForce />
        <NavTitle>
          <div
            className={styles.navTitleInner}
            onClick={() => navigate(`/notebooks/${notebook.id}/edit`)}
            data-testid="notebook-detail-edit"
          >
            <div
              className={styles.iconContainer}
              style={{ '--icon-color': navbarColor }}
            >
              {(() => { const Icon = notebook.iconName ? (lucideMap[notebook.iconName] ?? Book) : Book; return <Icon size={20} className={styles.navIcon} /> })()}
            </div>
            <span className={styles.navTitleText}>{notebook.title}</span>
          </div>
        </NavTitle>
        <NavRight>
          <Link
            onClick={() => setIsFilterPanelOpen(true)}
            className={styles.filterBtn}
            data-testid="notes-filter-open"
          >
            <Search size={20} />
            {activeFilterCount > 0 && (
              <Badge color="red" className={styles.filterBadge}>{activeFilterCount}</Badge>
            )}
          </Link>
        </NavRight>
      </Navbar>

      <div>
        {isError && notebook && !dismissNotebookError && (
          <Block className={styles.notesErrorBlock}>
            <p className={styles.notesErrorText}>Error al cargar. Mostrando datos guardados.</p>
            <span className={styles.retryLink} onClick={() => setDismissNotebookError(true)}>Descartar</span>
          </Block>
        )}

        {notesLoading && notesFetchStatus === 'paused' && (
          <Block className={styles.notesErrorBlock}>
            <p className={styles.notesErrorText}>Sin conexión — mostrando datos guardados.</p>
          </Block>
        )}

        {notesLoading && notesFetchStatus !== 'paused' && (
          <Block className={styles.notesLoadingBlock}>
            <Preloader size={44} />
          </Block>
        )}

        {!notesLoading && notesError && notes.length > 0 && !dismissNotesError && (
          <Block className={styles.notesErrorBlock}>
            <p className={styles.notesErrorText}>Error al cargar. Mostrando datos guardados.</p>
            <span className={styles.retryLink} onClick={() => setDismissNotesError(true)}>Descartar</span>
          </Block>
        )}

        {!notesLoading && notesError && notes.length === 0 && (
          <Block className={styles.notesErrorBlock}>
            <p className={styles.notesErrorText}>Error al cargar las notas.</p>
            <span className={styles.retryLink} onClick={() => window.location.reload()} data-testid="notes-retry">
              Reintentar
            </span>
          </Block>
        )}

        {!notesLoading && !notesError && notes.length === 0 && (
          activeFilterCount > 0
            ? (
              <Block className={styles.notesErrorBlock}>
                <p className={styles.notesErrorText}>
                  0 notas encontradas{filters.content ? ` para "${filters.content}"` : ''}
                </p>
              </Block>
            )
            : <NoteEmptyState />
        )}

        {!notesLoading && notes.length > 0 && activeFilterCount > 0 && (
          <Block className={styles.resultsCount}>
            <p className={styles.resultsText}>
              {notes.length} {notes.length === 1 ? 'nota encontrada' : 'notas encontradas'}
              {filters.content ? ` para "${filters.content}"` : ''}
            </p>
          </Block>
        )}

        {!notesLoading && notes.length > 0 && (
          <div className={styles.notesGrid}>
            {notes.map((note) => (
              <NoteCard key={note.id} note={note} notebookId={id} />
            ))}
          </div>
        )}
      </div>

      <Fab
        position="right-bottom"
        text="Nueva Nota"
        data-testid="note-create-fab"
        style={{
          '--f7-fab-bg-color': navbarColor,
          '--f7-fab-pressed-bg-color': navbarColor,
          '--f7-fab-text-color': '#fff',
          '--f7-glass-shadow-fab': '0 2px 8px rgba(0,0,0,0.28)',
          '--f7-touch-ripple-color': 'rgba(255,255,255,0.25)',
        }}
      >
        <Icon ios="f7:plus" md="material:add" />
        <FabButtons position="top">
          <FabButton
            fabClose
            label="Nota normal"
            onClick={() => navigate(`/notebooks/${id}/notes/create`)}
            data-testid="note-type-normal"
          >
            <FileText size={20} />
          </FabButton>
          <FabButton
            fabClose
            label="Smart Note"
            onClick={() => navigate(`/notebooks/${id}/notes/create?type=smart`)}
            data-testid="note-type-smart"
          >
            <Zap size={20} />
          </FabButton>
        </FabButtons>
      </Fab>
      <FabBackdrop />

      <NoteFilterPanel
        opened={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        filters={filters}
        onApply={(newFilters) => setFilters(newFilters)}
        tags={notebookTags}
      />
    </Page>
  )
}
