import React from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
} from 'date-fns';
import CalendarDayCell from './CalendarDayCell';
import { CalendarGridSkeleton } from '../../../components/common/Skeletons';
import styles from './Calendar.module.css';

export default function MonthlyView({
  currentDate,
  scheduledItems,
  isLoading,
  onPostClick,
  onUnschedule,
  onQuickAdd,
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 }); // Monday start
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Group scheduled items by dateStr: YYYY-MM-DD
  const itemsByDate = scheduledItems.reduce((acc, item) => {
    const d = item.assignment.scheduledDate;
    if (!acc[d]) acc[d] = [];
    acc[d].push(item);
    return acc;
  }, {});

  return (
    <div className={styles.monthlyContainer}>
      {/* Weekday Header */}
      <div className={styles.weekdayHeader}>
        {weekDays.map((day) => (
          <div key={day} className={styles.weekdayName}>
            {day}
          </div>
        ))}
      </div>
      {isLoading && <div className={styles.loadingBar} />}

      {/* Days Grid */}
      {isLoading && scheduledItems.length === 0 ? (
        <div style={{ padding: 12, flex: 1, display: 'flex' }}>
          <CalendarGridSkeleton cells={35} />
        </div>
      ) : (
        <div className={styles.daysGrid}>
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayNumber = format(day, 'd');
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isDayToday = isSameDay(day, new Date());
          const dayItems = itemsByDate[dateStr] || [];

          return (
            <CalendarDayCell
              key={dateStr}
              dateObj={day}
              dateStr={dateStr}
              dayNumber={dayNumber}
              isCurrentMonth={isCurrentMonth}
              isToday={isDayToday}
              items={dayItems}
              onPostClick={onPostClick}
              onUnschedule={onUnschedule}
              onQuickAdd={onQuickAdd}
            />
          );
        })}
      </div>
      )}
    </div>
  );
}

