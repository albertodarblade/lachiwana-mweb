import React from 'react'
import { CircleUser, Clock, Repeat, Trash2 } from 'lucide-react'
import TagChip from '../notebooks/TagChip'
import { formatDaysOfWeek } from '../../utils/recurrence'
import styles from './RecurrentTaskCard.module.css'

export default function RecurrentTaskCard({ task, tags = [], members = [], color, onEdit, onDelete }) {
  const { title, daysOfWeek = [], time, tags: taskTagIds = [], assignedTo, isCompleted } = task

  const resolvedTags = taskTagIds
    .map((tagId) => tags.find((t) => (t.id ?? t._id) === tagId))
    .filter(Boolean)

  const assignee = assignedTo ? members.find((m) => m.googleId === assignedTo) : null
  const daysLabel = formatDaysOfWeek(daysOfWeek)

  return (
    <div
      className={styles.card}
      style={{ '--card-color': color }}
      onClick={() => onEdit(task)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target.closest('button')) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEdit(task)
        }
      }}
      data-testid={`recurrent-task-card-${task.id}`}
    >
      <div className={styles.iconWrap} aria-hidden="true">
        <Repeat size={18} />
      </div>

      <div className={styles.content}>
        <p className={`${styles.title}${isCompleted ? ` ${styles.titleCompleted}` : ''}`}>{title}</p>
        <p className={styles.schedule}>
          <Clock size={13} className={styles.scheduleIcon} />
          {daysLabel ? `${daysLabel} · ${time}` : time}
        </p>
        {(resolvedTags.length > 0 || assignee) && (
          <div className={styles.meta}>
            {resolvedTags.length > 0 && (
              <div className={styles.tags}>
                {resolvedTags.map((tag) => (
                  <TagChip key={tag.id ?? tag._id} tag={tag} color={color} />
                ))}
              </div>
            )}
            {assignee && (
              <span className={styles.assignee}>
                {assignee.picture ? (
                  <img src={assignee.picture} alt="" className={styles.assigneeAvatar} />
                ) : (
                  <CircleUser size={14} className={styles.assigneeFallback} />
                )}
                {assignee.name}
              </span>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className={styles.deleteBtn}
        onClick={(e) => {
          e.stopPropagation()
          onDelete(task)
        }}
        aria-label={`Eliminar ${title}`}
        data-testid={`recurrent-task-delete-${task.id}`}
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
}
