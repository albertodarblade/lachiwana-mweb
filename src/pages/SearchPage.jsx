import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Page, Navbar, NavLeft, NavTitle, Preloader, Block } from 'framework7-react'
import { ArrowLeftRight, CheckSquare, FileText, Repeat2, Search } from 'lucide-react'
import { LUCIDE_ICONS } from '../components/IconSelector/lucideIcons'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import { useGlobalSearch } from '../hooks/useGlobalSearch'
import { navigate } from '../utils/f7navigate'
import styles from './SearchPage.module.css'

const lucideMap = Object.fromEntries(LUCIDE_ICONS.map(({ name, Icon }) => [name, Icon]))

const NOTEBOOK_TYPE_ORDER = { notes: 0, tasks: 1, transactions: 2 }
const MATCH_TYPE_ORDER = { note: 0, task: 1, recurrentTask: 2, transaction: 3 }
const CONTENT_TYPES = new Set(Object.keys(MATCH_TYPE_ORDER))

const MATCH_META = {
  note: { label: 'Nota', Icon: FileText },
  task: { label: 'Tarea', Icon: CheckSquare },
  recurrentTask: { label: 'Tarea recurrente', Icon: Repeat2 },
  transaction: { label: 'Transacción', Icon: ArrowLeftRight },
}

const NOTEBOOK_DEFAULT_ICON = {
  notes: FileText,
  tasks: CheckSquare,
  transactions: ArrowLeftRight,
}

function fieldLabel(field) {
  if (field === 'title') return 'Título'
  if (field === 'description') return 'Descripción'
  if (field === 'content') return 'Contenido'
  return null
}

function formatTransactionValue(value) {
  const number = Number(value ?? 0)
  const sign = number < 0 ? '-' : number > 0 ? '+' : ''
  return `${sign}Bs. ${Math.abs(number).toFixed(2)}`
}

function matchDestination(match) {
  const notebookId = match.notebookId
  if (match.type === 'note') return `/notebooks/${notebookId}/notes/${match.id}`
  if (match.type === 'task') return `/notebooks/${notebookId}/tasks/${match.id}`
  if (match.type === 'recurrentTask') return `/notebooks/${notebookId}/recurrent-tasks/${match.id}`
  if (match.type === 'transaction') return `/notebooks/${notebookId}/transactions/${match.id}/edit`
  return null
}

function MatchItem({ match, color }) {
  const meta = MATCH_META[match.type]
  if (!meta) return null

  const Icon = meta.Icon
  const field = fieldLabel(match.field)
  const value = match.details?.value

  function handleOpen() {
    const destination = matchDestination(match)
    if (destination) navigate(destination)
  }

    // Render markdown content for note-type results
  const isNote = match.type === 'note'

  return (
    <div
      className={styles.matchItem}
      onClick={handleOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleOpen() }}
      data-testid={`global-search-match-${match.type}-${match.id}`}
    >
      <span className={styles.matchIcon} style={{ '--icon-color': color }}>
        <Icon size={18} />
      </span>
      <div className={styles.matchBody}>
        <div className={styles.matchTop}>
          <span className={styles.matchType}>{meta.label}</span>
          {field && <span className={styles.matchField}>{field}</span>}
        </div>
        <span className={styles.matchTitle}>{match.title}</span>
        {match.type === 'transaction' && (
          <span className={`${styles.matchValue} ${value < 0 ? styles.negative : value > 0 ? styles.positive : ''}`}>
            {formatTransactionValue(value)}
          </span>
        )}
        {match.type === 'task' && match.details?.isCompleted && (
          <span className={styles.matchHint}>Completada</span>
        )}
        {isNote && (
          <Markdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
          >
            {match.details?.value}
          </Markdown>
        )}
      </div>
    </div>
  )
}

function NotebookGroup({ group, expanded, onToggle }) {
  const notebook = group.notebook ?? {}
  const DefaultIcon = NOTEBOOK_DEFAULT_ICON[notebook.type] ?? FileText
  const NotebookIcon = notebook.iconName ? (lucideMap[notebook.iconName] ?? DefaultIcon) : DefaultIcon
  const matches = group.contentMatches ?? []
  const visibleMatches = expanded ? matches : matches.slice(0, 5)
  const hasMore = matches.length > 5

  return (
    <section className={styles.group} data-testid={`global-search-group-${notebook.id}`}>
      <div className={styles.groupHeader}>
        <span className={styles.groupIcon} style={{ '--icon-color': notebook.color }}>
          <NotebookIcon size={20} />
        </span>
        <div className={styles.groupInfo}>
          <span className={styles.groupTitle}>{notebook.title}</span>
          <span className={styles.groupCount}>
            {matches.length} {matches.length === 1 ? 'coincidencia' : 'coincidencias'}
          </span>
        </div>
      </div>

      <div className={styles.matches}>
        {visibleMatches.map((match) => (
          <MatchItem key={`${match.type}-${match.id}`} match={match} color={notebook.color} />
        ))}
      </div>

      {hasMore && (
        <button className={styles.moreButton} onClick={onToggle} data-testid={`global-search-more-${notebook.id}`}>
          {expanded ? 'Ver menos' : 'Ver más...'}
        </button>
      )}
    </section>
  )
}

export default function SearchPage() {
  const [term, setTerm] = useState('')
  const [expanded, setExpanded] = useState({})
  const inputRef = useRef(null)

  const { data, isFetching, isError, refetch, debouncedQuery } = useGlobalSearch(term, { limit: 50 })

  useEffect(() => {
    setExpanded({})
  }, [debouncedQuery])

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 200)
    return () => clearTimeout(timer)
  }, [])

  const groups = useMemo(() => {
    return (data?.results ?? [])
      .map((group) => ({
        ...group,
        contentMatches: (group.matches ?? [])
          .filter((match) => CONTENT_TYPES.has(match.type))
          .sort((a, b) => {
            const typeDiff = (MATCH_TYPE_ORDER[a.type] ?? 99) - (MATCH_TYPE_ORDER[b.type] ?? 99)
            if (typeDiff !== 0) return typeDiff
            return new Date(b.updatedAt ?? b.createdAt) - new Date(a.updatedAt ?? a.createdAt)
          }),
      }))
      .filter((group) => group.contentMatches.length > 0)
      .sort((a, b) => {
        const typeDiff = (NOTEBOOK_TYPE_ORDER[a.notebook?.type] ?? 99) - (NOTEBOOK_TYPE_ORDER[b.notebook?.type] ?? 99)
        if (typeDiff !== 0) return typeDiff
        return (a.notebook?.title ?? '').localeCompare(b.notebook?.title ?? '')
      })
  }, [data])

  const hasQuery = debouncedQuery.length > 0
  const totalMatches = groups.reduce((sum, group) => sum + group.contentMatches.length, 0)

  function toggleGroup(notebookId) {
    setExpanded((prev) => ({ ...prev, [notebookId]: !prev[notebookId] }))
  }

  return (
    <Page className={styles.page}>
      <Navbar>
        <NavLeft backLink="Atrás" backLinkForce backLinkUrl="/" />
        <NavTitle>Buscar</NavTitle>
      </Navbar>

      <div className={styles.searchBar}>
        <Search size={20} className={styles.searchIcon} />
        <input
          ref={inputRef}
          type="text"
          className={styles.searchInput}
          placeholder="Buscar notas, tareas y transacciones..."
          value={term}
          onInput={(e) => setTerm(e.target.value)}
          data-testid="global-search-input"
        />
        {isFetching && <Preloader size={20} className={styles.inlinePreloader} />}
      </div>

      {!hasQuery && (
        <Block className={styles.centered}>
          <p>Escribe para buscar en tus cuadernos.</p>
        </Block>
      )}

      {hasQuery && isError && (
        <Block className={styles.centered}>
          <p>Error al realizar la búsqueda.</p>
          <span className={styles.retryLink} onClick={() => refetch()} data-testid="global-search-retry">
            Reintentar
          </span>
        </Block>
      )}

      {hasQuery && !isError && isFetching && groups.length === 0 && (
        <Block className={styles.centered}>
          <Preloader size={44} />
        </Block>
      )}

      {hasQuery && !isError && !isFetching && totalMatches === 0 && (
        <Block className={styles.centered}>
          <p>No se encontraron resultados para “{debouncedQuery}”.</p>
        </Block>
      )}

      {groups.length > 0 && (
        <div className={styles.results} data-testid="global-search-results">
          <div className={styles.resultsSummary}>
            {totalMatches} {totalMatches === 1 ? 'resultado' : 'resultados'} en {groups.length} {groups.length === 1 ? 'cuaderno' : 'cuadernos'}
          </div>
          {groups.map((group) => (
            <NotebookGroup
              key={group.notebook?.id}
              group={group}
              expanded={!!expanded[group.notebook?.id]}
              onToggle={() => toggleGroup(group.notebook?.id)}
            />
          ))}
        </div>
      )}
    </Page>
  )
}
