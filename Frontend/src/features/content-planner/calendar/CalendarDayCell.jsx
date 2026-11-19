import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import CalendarPostCard from './CalendarPostCard';
import styles from './Calendar.module.css';

export default function CalendarDayCell({
  dateObj,
  dateStr,
  dayNumber,
  isCurrentMonth,
  isToday,
  items = [],
  onPostClick,
  onUnschedule,
  onQuickAdd,
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `date_cell_${dateStr}`,
    data: {
      type: 'date-cell',
      dateStr,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={`${styles.dayCell} ${!isCurrentMonth ? styles.otherMonth : ''} ${
        isToday ? styles.todayCell : ''
      } ${isOver ? styles.cellDropTarget : ''}`}
      onClick={() => onQuickAdd(dateStr)}
    >
      <div className={styles.cellHeader}>
        <span className={`${styles.dayNumber} ${isToday ? styles.todayNumber : ''}`}>
          {dayNumber}
        </span>
        <button
          className={styles.cellAddBtn}
          title={`Add post on ${dateStr}`}
          onClick={(e) => {
            e.stopPropagation();
            onQuickAdd(dateStr);
          }}
        >
          <Plus size={13} />
        </button>
      </div>

      <div className={styles.cellContentList}>
        {items.map((item) => (
          <CalendarPostCard
            key={item.assignment.id}
            item={item}
            onClick={onPostClick}
            onUnschedule={onUnschedule}
          />
        ))}
      </div>
    </div>
  );
}

