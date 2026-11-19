import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import { usePlannerStore } from '../../../store/usePlannerStore';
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
  const { canSchedule, canCreateContent } = usePlannerStore();
  const isSchedulable = canSchedule ? canSchedule() : true;
  const isCreatable = canCreateContent ? canCreateContent() : true;

  const { isOver, setNodeRef } = useDroppable({
    id: `date_cell_${dateStr}`,
    disabled: !isSchedulable,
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
      } ${isOver && isSchedulable ? styles.cellDropTarget : ''}`}
      onClick={() => {
        if (isCreatable && isSchedulable) onQuickAdd(dateStr);
      }}
    >
      <div className={styles.cellHeader}>
        <span className={`${styles.dayNumber} ${isToday ? styles.todayNumber : ''}`}>
          {dayNumber}
        </span>
        {isCreatable && isSchedulable && (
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
        )}
      </div>

      <div className={styles.cellContentList}>
        {items.map((item) => (
          <CalendarPostCard
            key={item.assignment.id}
            item={item}
            canDrag={isSchedulable}
            canUnschedule={isSchedulable}
            onClick={onPostClick}
            onUnschedule={onUnschedule}
          />
        ))}
      </div>
    </div>
  );
}

