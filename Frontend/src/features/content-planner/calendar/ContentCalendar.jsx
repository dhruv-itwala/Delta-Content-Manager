import React from 'react';
import { usePlannerStore } from '../../../store/usePlannerStore';
import MonthlyView from './MonthlyView';
import WeeklyView from './WeeklyView';
import TodayView from './TodayView';
import styles from './Calendar.module.css';

export default function ContentCalendar() {
  const {
    currentView,
    currentDate,
    isLoadingMonthData,
    getScheduledItems,
    openEditor,
    unassignItem,
    scheduleItem,
  } = usePlannerStore();

  const scheduledItems = getScheduledItems();

  const handleQuickAdd = (dateStr) => {
    // Open editor and set default scheduled date
    openEditor(null);
  };

  return (
    <section className={styles.calendarSection} aria-label="Content Calendar">
      {currentView === 'month' && (
        <MonthlyView
          currentDate={currentDate}
          scheduledItems={scheduledItems}
          isLoading={isLoadingMonthData}
          onPostClick={openEditor}
          onUnschedule={unassignItem}
          onQuickAdd={handleQuickAdd}
        />
      )}

      {currentView === 'week' && (
        <WeeklyView
          currentDate={currentDate}
          scheduledItems={scheduledItems}
          isLoading={isLoadingMonthData}
          onPostClick={openEditor}
          onUnschedule={unassignItem}
          onQuickAdd={handleQuickAdd}
        />
      )}

      {currentView === 'today' && (
        <TodayView
          currentDate={currentDate}
          scheduledItems={scheduledItems}
          isLoading={isLoadingMonthData}
          onPostClick={openEditor}
          onQuickAdd={handleQuickAdd}
        />
      )}
    </section>
  );
}

