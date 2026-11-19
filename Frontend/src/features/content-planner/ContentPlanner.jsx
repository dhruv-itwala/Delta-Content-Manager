import React, { useRef, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core';
import { usePlannerStore } from '../../store/usePlannerStore';
import InstagramFeed from './instagram-grid/InstagramFeed';
import ContentCalendar from './calendar/ContentCalendar';
import ContentInventory from './inventory/ContentInventory';
import Header from '../navigation/Header';
import PostEditorModal from './editor/PostEditorModal';
import ExportModal from './components/ExportModal';
import CreateBrandModal from '../brands/CreateBrandModal';
import ImportSpreadsheetModal from '../spreadsheet-import/ImportSpreadsheetModal';
import SheetSyncModal from '../spreadsheet-sync/SheetSyncModal';
import styles from './ContentPlanner.module.css';

export default function ContentPlanner() {
  const { brandSlug } = useParams();
  const navigate = useNavigate();

  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    scheduleItem,
    rescheduleItem,
    isCreateBrandOpen,
    closeCreateBrand,
    isImportModalOpen,
    closeImportModal,
    getActiveBrand,
    autoSyncBrandSheet,
  } = usePlannerStore();

  const brand =
    brands.find(
      (b) =>
        b.slug === brandSlug ||
        b.handle?.replace(/^@/, '') === brandSlug ||
        b.id === brandSlug
    ) || getActiveBrand();

  // If no brand exists, do NOT show feed and calendar - redirect to onboard or dashboard
  useEffect(() => {
    if (brands.length === 0) {
      navigate('/brand-onboard', { replace: true });
      return;
    }
    if (!brand) {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (brand && brand.id !== activeBrandId) {
      setActiveBrandId(brand.id);
    }
  }, [brandSlug, brand, activeBrandId, brands.length, navigate, setActiveBrandId]);

  // Automatic sheet synchronization on mount / brand switch
  useEffect(() => {
    if (brand?.googleSheetLink) {
      autoSyncBrandSheet(brand.id);
    }
  }, [brand?.id, brand?.googleSheetLink]);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const feedContainerRef = useRef(null);

  if (!brand) return null;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const handleGlobalDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data?.current;
    const overData = over.data?.current;

    // Dropped onto a calendar date cell
    if (overData?.type === 'date-cell') {
      const targetDateStr = overData.dateStr;

      if (activeData?.type === 'inventory-item') {
        // Schedule unscheduled item
        scheduleItem(activeData.contentItemId, targetDateStr);
      } else if (activeData?.type === 'calendar-item') {
        // Reschedule item
        rescheduleItem(activeData.assignmentId, targetDateStr);
      }
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleGlobalDragEnd}
    >
      <div className={styles.plannerWrapper}>
        <Header onOpenExport={() => setIsExportOpen(true)} />

        <div className={styles.workspaceBody}>
          {/* Section 1: Instagram Visual Feed (32–38% width) */}
          <div className={styles.feedColumn}>
            <InstagramFeed feedContainerRef={feedContainerRef} />
          </div>

          {/* Section 2: Content Calendar (Remaining Space) */}
          <div className={styles.calendarColumn}>
            <ContentCalendar />
          </div>

          {/* Section 3: Deliverables Inventory Drawer */}
          <ContentInventory />
        </div>

        {/* Global Modals */}
        <PostEditorModal />
        <CreateBrandModal isOpen={isCreateBrandOpen} onClose={closeCreateBrand} />
        <ImportSpreadsheetModal isOpen={isImportModalOpen} onClose={closeImportModal} />
        <SheetSyncModal />
        <ExportModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          feedContainerRef={feedContainerRef}
        />
      </div>
    </DndContext>
  );
}
