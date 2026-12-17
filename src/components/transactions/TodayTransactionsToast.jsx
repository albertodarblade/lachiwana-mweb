import React, { useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Sheet, PageContent } from 'framework7-react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { fetchTransactions } from '../../api/transactions'
import TransactionCard from './TransactionCard'
import { navigate } from '../../utils/f7navigate'
import styles from './TodayTransactionsToast.module.css'

function todayStr() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatAmount(value) {
  const abs = Math.abs(value ?? 0).toFixed(2)
  return `Bs. ${abs}`
}

export default function TodayTransactionsToast({ notebooks = [], bottomOffset = 16 }) {
  const [opened, setOpened] = useState(false)

  const txNotebooks = useMemo(
    () => (notebooks ?? []).filter((n) => n.type === 'transactions'),
    [notebooks]
  )

  const today = useMemo(() => todayStr(), [])
  const range = useMemo(
    () => ({ from: `${today}T00:00:00.000Z`, to: `${today}T23:59:59.999Z` }),
    [today]
  )

  const queries = useQueries({
    queries: txNotebooks.map((nb) => ({
      queryKey: ['transactions', nb.id, range],
      queryFn: () => fetchTransactions(nb.id, range),
      staleTime: 0,
      enabled: !!nb.id,
      select: (res) =>
        (res?.data ?? res ?? []).map((t) => ({ ...t, __notebookId: nb.id })),
    })),
  })

  const notebookById = useMemo(() => {
    const map = {}
    for (const nb of txNotebooks) map[nb.id] = nb
    return map
  }, [txNotebooks])

  const todayTransactions = useMemo(() => {
    const all = queries.flatMap((q) => q.data ?? [])
    return all
      .filter((t) => (t.date ?? '').slice(0, 10) === today)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [queries, today])

  const totalExpenses = todayTransactions
    .filter((t) => (t.value ?? 0) < 0)
    .reduce((acc, t) => acc + Math.abs(t.value ?? 0), 0)
  const totalIncome = todayTransactions
    .filter((t) => (t.value ?? 0) > 0)
    .reduce((acc, t) => acc + (t.value ?? 0), 0)

  if (todayTransactions.length === 0) return null
  if (totalExpenses === 0 && totalIncome === 0) return null

  function resolveTags(t) {
    const nb = notebookById[t.__notebookId]
    const notebookTags = nb?.tags ?? []
    return (t.tags ?? [])
      .map((tagId) => notebookTags.find((tag) => (tag.id ?? tag._id) === tagId))
      .filter(Boolean)
  }

  function handleSelect(t) {
    setOpened(false)
    navigate(`/notebooks/${t.__notebookId}/transactions/${t.id}/edit`)
  }

  return (
    <>
      <div
        className={styles.toast}
        style={{ bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))` }}
        onClick={() => setOpened(true)}
        data-testid="today-transactions-toast"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOpened(true) }}
      >
        <span className={styles.label}>Hoy</span>
        <div className={styles.chips}>
          {totalIncome > 0 && (
            <span className={`${styles.chip} ${styles.income}`} data-testid="today-income-chip">
              +{formatAmount(totalIncome)}
            </span>
          )}
          {totalExpenses > 0 && (
            <span className={`${styles.chip} ${styles.expense}`} data-testid="today-expense-chip">
              -{formatAmount(totalExpenses)}
            </span>
          )}
        </div>
      </div>

      <Sheet
        opened={opened}
        onSheetClosed={() => setOpened(false)}
        backdrop
        closeByBackdropClick
        swipeToClose
        swipeHandler=".today-tx-swipe-handle"
        style={{ height: '85vh' }}
      >
        <PageContent
          className={styles.sheetContent}
          style={{ paddingBottom: 24 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpened(false)
          }}
        >
          <div className="today-tx-swipe-handle" style={{ padding: '10px 0 6px', display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 36, height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.2)' }} />
          </div>
          <div style={{ padding: '4px 16px 8px' }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>Movimientos de hoy</div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>
              {todayTransactions.length} {todayTransactions.length === 1 ? 'movimiento' : 'movimientos'}
            </div>
          </div>
          <div className={styles.summaryBar}>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}><TrendingDown size={14} /> Gastos</span>
              <span className={`${styles.summaryValue} ${styles.expenseValue}`}>{formatAmount(totalExpenses)}</span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}><TrendingUp size={14} /> Ingresos</span>
              <span className={`${styles.summaryValue} ${styles.incomeValue}`}>{formatAmount(totalIncome)}</span>
            </div>
          </div>
          <div
            className={styles.transactionsList}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpened(false)
            }}
          >
            {todayTransactions.map((t) => (
              <TransactionCard
                key={`${t.__notebookId}-${t.id}`}
                transaction={{ ...t, tags: resolveTags(t) }}
                color={notebookById[t.__notebookId]?.color}
                onClick={() => handleSelect(t)}
              />
            ))}
          </div>
        </PageContent>
      </Sheet>
    </>
  )
}
