import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '../services/api';
import {
  initialOrganizations,
  initialBrands,
  initialPlans,
  initialContentItems,
  initialAssignments,
} from '../data/mockData';

export const usePlannerStore = create(
  persist(
    (set, get) => ({
      // Active Module Routing
      activeModule: 'planner', // 'planner' | 'library' | 'instagram' | 'team' | 'settings' | 'admin'
      setActiveModule: (module) => set({ activeModule: module }),

      // Agency Context & Auth
      currentAgency: null,
      setAgency: (agency) => set({ currentAgency: agency }),
      logoutAgency: () =>
        set({
          currentAgency: null,
          currentUser: null,
          activeBrandId: null,
          activePlanId: null,
        }),

      // Super Admin Context
      adminUser: null,
      setAdminUser: (admin) => set({ adminUser: admin }),
      logoutAdmin: () => set({ adminUser: null }),

      // User Authentication
      currentUser: null,
      isAuthModalOpen: false,
      authMode: 'login', // 'login' | 'agency' | 'register'
      openAuthModal: (mode = 'login') => set({ isAuthModalOpen: true, authMode: mode }),
      closeAuthModal: () => set({ isAuthModalOpen: false }),
      setCurrentUser: (user) => set({ currentUser: user }),
      logoutUser: () => set({ currentUser: null }),

      // Full Data Reset
      clearAllData: () => {
        set({
          organizations: [],
          brands: [],
          plans: [],
          contentItems: [],
          assignments: [],
          teamMembers: [],
          libraryAssets: [],
          activeOrgId: null,
          activeBrandId: null,
          activePlanId: null,
        });
        try {
          localStorage.removeItem('delta_content_manager_store_v4');
        } catch {
          // Ignore
        }
      },

      // Clean Data entities
      organizations: initialOrganizations,
      brands: initialBrands,
      plans: initialPlans,
      contentItems: initialContentItems,
      assignments: initialAssignments,

      // Team Members
      teamMembers: [],
      addTeamMember: (member) => set((state) => ({ teamMembers: [member, ...state.teamMembers] })),
      updateTeamMember: (id, updates) =>
        set((state) => ({
          teamMembers: state.teamMembers.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        })),
      removeTeamMember: (id) =>
        set((state) => ({ teamMembers: state.teamMembers.filter((m) => m.id !== id) })),

      // Content Library Assets (Master Media Deliverables)
      libraryAssets: [],
      addLibraryAsset: (asset) =>
        set((state) => ({
          libraryAssets: [
            {
              id: `asset_${Date.now()}`,
              createdAt: new Date().toISOString(),
              ...asset,
            },
            ...state.libraryAssets,
          ],
        })),
      removeLibraryAsset: (id) =>
        set((state) => ({ libraryAssets: state.libraryAssets.filter((a) => a.id !== id) })),

      // Google APIs & Settings Configuration
      googleConfig: {
        googleApiKey: '',
        googleClientId: '',
        driveFolderUrl: '',
        sheetsSpreadsheetUrl: '',
        autoSyncSheets: true,
      },
      updateGoogleConfig: (updates) =>
        set((state) => ({
          googleConfig: { ...state.googleConfig, ...updates },
        })),

      // Instagram Public Channel Status
      instagramSyncStatus: {
        isSyncing: false,
        lastSyncedAt: null,
      },
      setInstagramSyncStatus: (status) =>
        set((state) => ({
          instagramSyncStatus: { ...state.instagramSyncStatus, ...status },
        })),

      // UI & Active State
      activeOrgId: null,
      activeBrandId: null,
      activePlanId: null,
      currentDate: new Date(),
      currentView: 'month', // 'month' | 'week' | 'today'
      feedMode: 'publishing', // 'publishing' | 'profile'
      isSidebarCollapsed: false,
      isInventoryOpen: true,

      // Selected item / modal
      selectedContentId: null,
      isEditorOpen: false,
      isCreateBrandOpen: false,
      isImportModalOpen: false,
      isSheetSyncModalOpen: false,
      sheetSyncTab: 'pull', // 'pull' | 'push'
      openSheetSyncModal: (mode = 'pull') => set({ isSheetSyncModalOpen: true, sheetSyncTab: mode }),
      closeSheetSyncModal: () => set({ isSheetSyncModalOpen: false }),
      setSheetSyncTab: (tab) => set({ sheetSyncTab: tab }),

      // Google Sheet Automatic Background Synchronization
      isAutoSyncing: false,
      autoSyncStatus: '',
      autoSyncError: '',
      autoSyncBrandSheet: async (targetBrandId = null, options = {}) => {
        const state = get();
        const brandId = targetBrandId || state.activeBrandId;
        const brand = state.brands.find((b) => b.id === brandId);
        if (!brand || !brand.googleSheetLink) return;

        set({ isAutoSyncing: true, autoSyncError: '' });

        try {
          const month = options.month !== undefined ? options.month : state.currentDate.getMonth();
          const year = options.year !== undefined ? options.year : state.currentDate.getFullYear();

          const res = await api.google.autoSync({
            brandId: brand.id,
            sheetUrl: brand.googleSheetLink,
            apiKey: brand.googleApiKey,
            serviceAccount: brand.googleServiceAccountJson,
            month,
            year,
            tabName: options.tabName,
          });

          const json = res.data;
          if (!json?.success) {
            throw new Error(json?.message || 'Auto-sync failed');
          }

          const items = json.data?.items || [];
          const tabName = json.data?.tabName || 'Sheet';

          if (items.length > 0) {
            // Find or create target plan
            let targetPlan = get().plans.find(
              (p) => p.brandId === brand.id && p.month === month && p.year === year
            );

            if (!targetPlan) {
              const newPlanId = `plan_${Date.now()}`;
              targetPlan = {
                id: newPlanId,
                organizationId: brand.organizationId || state.activeOrgId,
                brandId: brand.id,
                title: `${tabName} Plan`,
                month,
                year,
                status: 'active',
              };
              set((prev) => ({
                plans: [...prev.plans, targetPlan],
                activePlanId: targetPlan.id,
              }));
            }

            // Filter out empty ghost items from Google Sheet
            const validRows = items.filter((row) => {
              if (!row) return false;
              const hasTitle = row.title && row.title !== 'undefined' && row.title !== 'null';
              const hasCaption = row.caption && row.caption !== 'undefined' && row.caption !== 'null';
              const hasMedia = row.mediaUrl && row.mediaUrl !== 'undefined' && row.mediaUrl !== 'null';
              const hasDate = row.scheduledDate && row.scheduledDate !== 'undefined' && row.scheduledDate !== 'null';
              return hasTitle || hasCaption || hasMedia || hasDate;
            });

            // Find existing scheduled items for this brand & month to replace and prevent duplicate accumulation
            const currentAssignments = get().assignments;
            const existingSyncedIds = new Set(
              currentAssignments
                .filter((a) => {
                  if (a.brandId !== brand.id) return false;
                  if (!a.scheduledDate) return false;
                  const d = new Date(a.scheduledDate);
                  return d.getMonth() === month && d.getFullYear() === year;
                })
                .map((a) => a.contentItemId)
            );

            const keepAssignments = currentAssignments.filter((a) => {
              if (a.brandId !== brand.id) return true;
              if (!a.scheduledDate) return true;
              const d = new Date(a.scheduledDate);
              return d.getMonth() !== month || d.getFullYear() !== year;
            });

            // Clean up old synced items & corrupt ghost items to keep contentItems lean
            const keepContentItems = get().contentItems.filter((ci) => {
              if (existingSyncedIds.has(ci.id)) return false;
              if (!ci.title || ci.title === 'undefined' || ci.title === 'null') return false;
              return true;
            });

            // Create deliverables and assignments from spreadsheet rows
            const newContentItems = [];
            const newAssignments = [];
            let pos = 1;

            for (const row of validRows) {
              const itemId = `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
              const cleanTitle =
                row.title && row.title !== 'undefined' && row.title !== 'null'
                  ? row.title
                  : `Post ${row.scheduledDate || pos}`;
              const cleanCaption =
                row.caption && row.caption !== 'undefined' && row.caption !== 'null'
                  ? row.caption
                  : '';
              const cleanMediaUrl =
                row.mediaUrl && row.mediaUrl !== 'undefined' && row.mediaUrl !== 'null'
                  ? row.mediaUrl
                  : '';

              const item = {
                id: itemId,
                organizationId: brand.organizationId || state.activeOrgId,
                brandId: brand.id,
                title: cleanTitle,
                contentType: row.contentType || 'single',
                status: row.scheduledDate ? 'scheduled' : 'ready',
                platform: 'instagram',
                caption: cleanCaption,
                hashtags: row.hashtags || [],
                media: cleanMediaUrl
                  ? [{ url: cleanMediaUrl, type: 'image', isCover: true }]
                  : [],
                createdAt: new Date().toISOString(),
              };
              newContentItems.push(item);

              if (row.scheduledDate) {
                newAssignments.push({
                  id: `assign_${Date.now()}_${pos}`,
                  organizationId: brand.organizationId || state.activeOrgId,
                  brandId: brand.id,
                  calendarPlanId: targetPlan.id,
                  contentItemId: itemId,
                  scheduledDate: row.scheduledDate,
                  publishTime: '12:00',
                  sequencePosition: pos++,
                  status: 'scheduled',
                });
              }
            }

            set((prev) => ({
              contentItems: [...newContentItems, ...keepContentItems],
              assignments: [...keepAssignments, ...newAssignments],
              brands: prev.brands.map((b) =>
                b.id === brand.id
                  ? {
                      ...b,
                      lastSyncedFromSheetAt: new Date().toISOString(),
                      sheetSyncStatus: 'synced',
                    }
                  : b
              ),
              isAutoSyncing: false,
              autoSyncStatus: `🟢 Auto-synced ${validRows.length} posts from Google Sheet tab "${tabName}"!`,
            }));
          } else {
            set({
              isAutoSyncing: false,
              autoSyncStatus: `Checked tab "${tabName}": 0 posts found.`,
            });
          }
        } catch (err) {
          console.warn('[Google Sheets Auto-Sync Notice]', err.message);
          set({
            isAutoSyncing: false,
            autoSyncError: err.message,
          });
        }
      },

      // Google Service Account Auto-Write to Google Sheet
      isPushingToSheet: false,
      lastSheetPushResult: null,

      pushToGoogleSheet: async (targetBrandId = null, forcedTab = null) => {
        const state = get();
        const brandId = targetBrandId || state.activeBrandId;
        const brand = state.brands.find((b) => b.id === brandId);
        if (!brand || !brand.googleSheetLink || !brand.googleServiceAccountJson) return null;

        set({ isPushingToSheet: true });

        const monthNames = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const month = state.currentDate.getMonth();
        const year = state.currentDate.getFullYear();
        const tabName = forcedTab || `${monthNames[month]} ${year}`;

        // Get brand assignments for active month
        const brandAssignments = state.assignments
          .filter((a) => {
            if (a.brandId !== brand.id) return false;
            if (!a.scheduledDate) return false;
            const d = new Date(a.scheduledDate);
            return d.getMonth() === month && d.getFullYear() === year;
          })
          .map((a) => {
            const item = state.contentItems.find((ci) => ci.id === a.contentItemId) || {};
            return {
              scheduledDate: a.scheduledDate,
              contentItemId: item,
            };
          });

        try {
          const res = await api.google.write({
            brandId: brand.id,
            sheetUrl: brand.googleSheetLink,
            serviceAccount: brand.googleServiceAccountJson,
            tabName,
            assignments: brandAssignments,
            brandName: brand.name,
          });

          const json = res.data;
          if (json?.success) {
            set((prev) => ({
              isPushingToSheet: false,
              lastSheetPushResult: json.data,
              brands: prev.brands.map((b) =>
                b.id === brand.id
                  ? {
                      ...b,
                      lastUpdatedSheetAt: new Date().toISOString(),
                      sheetSyncStatus: 'synced',
                    }
                  : b
              ),
            }));
            return json.data;
          } else {
            set({ isPushingToSheet: false });
            return null;
          }
        } catch (err) {
          console.warn('[Auto-Push To Google Sheet Notice]', err.message);
          set({ isPushingToSheet: false });
          return null;
        }
      },

      // Helper to automatically trigger real-time push whenever content changes
      triggerAutoPushIfConfigured: () => {
        const state = get();
        const brand = state.getActiveBrand();
        if (brand?.googleSheetLink && brand?.googleServiceAccountJson) {
          if (window._autoPushTimeout) clearTimeout(window._autoPushTimeout);
          window._autoPushTimeout = setTimeout(() => {
            get().pushToGoogleSheet();
          }, 800);
        }
      },

      // Filters & Search
      searchQuery: '',
      contentTypeFilter: 'all',
      statusFilter: 'all',

      // Brand Operations
      fetchBrands: async () => {
        try {
          const res = await api.brands.getAll();
          if (res.data?.data && Array.isArray(res.data.data)) {
            const backendBrands = res.data.data.map((b) => ({
              ...b,
              id: b._id || b.id,
              slug: b.slug || b.handle?.replace(/^@/, '') || b.name?.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            }));
            set((state) => ({
              brands: backendBrands,
              activeBrandId: backendBrands.some((b) => b.id === state.activeBrandId || b._id === state.activeBrandId)
                ? state.activeBrandId
                : backendBrands[0]?.id || null,
            }));
          }
        } catch (e) {
          // offline or error fallback
        }
      },

      getBrandBySlug: (slug) => {
        if (!slug) return null;
        const clean = String(slug).toLowerCase().replace(/^@/, '');
        return (
          get().brands.find(
            (b) =>
              (b.slug && b.slug.toLowerCase() === clean) ||
              (b.handle && b.handle.toLowerCase().replace(/^@/, '') === clean) ||
              (b.id && String(b.id) === slug) ||
              (b._id && String(b._id) === slug) ||
              (b.name && b.name.toLowerCase().replace(/[^a-z0-9]/g, '-') === clean)
          ) || null
        );
      },

      createBrand: async (brandData) => {
        const orgId = get().activeOrgId || 'org_default';
        const cleanHandle = (brandData.handle || '').trim().replace(/^@/, '');
        const slug = cleanHandle || (brandData.name || 'brand').toLowerCase().replace(/[^a-z0-9]/g, '-');

        let createdBrandId = `brand_${Date.now()}`;
        let savedDbBrand = null;

        try {
          const res = await api.brands.create({
            ...brandData,
            handle: `@${cleanHandle}`,
            slug,
          });
          if (res.data?.data?._id) {
            savedDbBrand = res.data.data;
            createdBrandId = savedDbBrand._id;
          }
        } catch (err) {
          console.warn('[Brand Creation Database Notice]', err.message);
        }

        const newBrand = {
          id: createdBrandId,
          _id: createdBrandId,
          slug,
          organizationId: orgId,
          name: brandData.name,
          handle: `@${cleanHandle}`,
          tagline: brandData.tagline || '',
          bio: brandData.bio || '',
          avatar: brandData.avatar || '',
          googleDriveLink: brandData.googleDriveLink || '',
          googleSheetLink: brandData.googleSheetLink || '',
          googleApiKey: brandData.googleApiKey || '',
          googleServiceAccountJson: brandData.googleServiceAccountJson || '',
          googleServiceAccountEmail: brandData.googleServiceAccountEmail || '',
          googleWebhookUrl: brandData.googleWebhookUrl || '',
          lastSyncedFromSheetAt: null,
          lastUpdatedSheetAt: null,
          sheetSyncStatus: 'idle',
          followers: '0',
          postsCount: 0,
          followingCount: 0,
          lastSyncedAt: null,
          ...(savedDbBrand || {}),
        };

        const now = new Date();
        const planId = `plan_${Date.now()}`;
        const newPlan = {
          id: planId,
          organizationId: orgId,
          brandId: createdBrandId,
          title: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()} Content Plan`,
          month: now.getMonth(),
          year: now.getFullYear(),
          status: 'active',
        };

        set((state) => ({
          brands: [...state.brands.filter((b) => b.id !== createdBrandId), newBrand],
          plans: [...state.plans, newPlan],
          activeBrandId: createdBrandId,
          activePlanId: planId,
        }));

        // Auto-sync immediately when a Google Sheet is added
        if (newBrand.googleSheetLink) {
          setTimeout(() => get().autoSyncBrandSheet(createdBrandId), 100);
        }

        return newBrand;
      },

      updateBrand: async (brandId, updates) => {
        try {
          await api.brands.update(brandId, updates);
        } catch (e) {}

        set((state) => ({
          brands: state.brands.map((b) =>
            b.id === brandId || b._id === brandId ? { ...b, ...updates } : b
          ),
        }));

        // If sheet link was updated, auto-sync immediately
        if (updates.googleSheetLink !== undefined) {
          setTimeout(() => get().autoSyncBrandSheet(brandId), 100);
        }
      },

      deleteBrand: async (brandId) => {
        try {
          await api.brands.delete(brandId);
        } catch (e) {
          console.warn('[Delete Brand API Notice]', e.message);
        }

        set((state) => {
          const remainingBrands = state.brands.filter(
            (b) => b.id !== brandId && b._id !== brandId && b.slug !== brandId
          );
          const nextBrand = remainingBrands.length > 0 ? remainingBrands[0] : null;
          return {
            brands: remainingBrands,
            plans: state.plans.filter((p) => p.brandId !== brandId),
            contentItems: state.contentItems.filter((c) => c.brandId !== brandId),
            assignments: state.assignments.filter((a) => a.brandId !== brandId),
            activeBrandId: nextBrand ? (nextBrand.id || nextBrand._id) : null,
          };
        });
      },

      setActiveBrandId: (brandId) => {
        const state = get();
        const brandPlans = state.plans.filter((p) => p.brandId === brandId);
        const firstPlan = brandPlans.length > 0 ? brandPlans[0] : null;

        set({
          activeBrandId: brandId,
          activePlanId: firstPlan ? firstPlan.id : null,
          selectedContentId: null,
          isEditorOpen: false,
        });

        // Auto-sync on brand switch if brand has attached Google Sheet
        const brand = state.brands.find((b) => b.id === brandId);
        if (brand?.googleSheetLink) {
          setTimeout(() => get().autoSyncBrandSheet(brandId), 100);
        }
      },

      setActivePlanId: (planId) => set({ activePlanId: planId }),
      setCurrentView: (view) => set({ currentView: view }),
      setFeedMode: (mode) => set({ feedMode: mode }),
      setCurrentDate: (date) => {
        set({ currentDate: date });
        const state = get();
        const brand = state.getActiveBrand();
        if (brand?.googleSheetLink) {
          setTimeout(
            () =>
              get().autoSyncBrandSheet(brand.id, {
                month: date.getMonth(),
                year: date.getFullYear(),
              }),
            150
          );
        }
      },
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      toggleInventory: () => set((state) => ({ isInventoryOpen: !state.isInventoryOpen })),

      setSearchQuery: (query) => set({ searchQuery: query }),
      setContentTypeFilter: (type) => set({ contentTypeFilter: type }),
      setStatusFilter: (status) => set({ statusFilter: status }),

      openEditor: (contentId = null) => {
        set({
          selectedContentId: contentId,
          isEditorOpen: true,
        });
      },

      closeEditor: () => {
        set({
          selectedContentId: null,
          isEditorOpen: false,
        });
      },

      openCreateBrand: () => set({ isCreateBrandOpen: true }),
      closeCreateBrand: () => set({ isCreateBrandOpen: false }),
      openImportModal: () => set({ isImportModalOpen: true }),
      closeImportModal: () => set({ isImportModalOpen: false }),

      // Content Operations
      createContentItem: (itemData) => {
        const state = get();
        const newItem = {
          id: `item_${Date.now()}`,
          organizationId: state.activeOrgId,
          brandId: state.activeBrandId,
          title: itemData.title || 'Untitled Deliverable',
          contentType: itemData.contentType || 'single',
          status: itemData.status || 'draft',
          platform: 'instagram',
          caption: itemData.caption || '',
          hashtags: itemData.hashtags || [],
          media: itemData.media?.length
            ? itemData.media
            : [
                {
                  url: itemData.mediaUrl || '',
                  type: 'image',
                  isCover: true,
                },
              ],
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          contentItems: [newItem, ...state.contentItems],
        }));

        return newItem;
      },

      updateContentItem: (itemId, updates) => {
        set((state) => ({
          contentItems: state.contentItems.map((item) =>
            item.id === itemId ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
          ),
        }));
        get().triggerAutoPushIfConfigured();
      },

      deleteContentItem: (itemId) => {
        set((state) => ({
          contentItems: state.contentItems.filter((i) => i.id !== itemId),
          assignments: state.assignments.filter((a) => a.contentItemId !== itemId),
          selectedContentId: state.selectedContentId === itemId ? null : state.selectedContentId,
          isEditorOpen: state.selectedContentId === itemId ? false : state.isEditorOpen,
        }));
        get().triggerAutoPushIfConfigured();
      },

      // Scheduling & Assignment Operations
      scheduleItem: (contentItemId, dateStr, publishTime = '12:00') => {
        const state = get();
        if (!state.activeBrandId || !state.activePlanId) return;

        const existingIndex = state.assignments.findIndex(
          (a) => a.contentItemId === contentItemId && a.calendarPlanId === state.activePlanId
        );

        const brandAssignments = state.assignments.filter(
          (a) => a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId
        );

        if (existingIndex >= 0) {
          const updated = [...state.assignments];
          updated[existingIndex] = {
            ...updated[existingIndex],
            scheduledDate: dateStr,
            publishTime,
            status: 'scheduled',
          };
          set({ assignments: updated });
        } else {
          const newAssignment = {
            id: `assign_${Date.now()}`,
            organizationId: state.activeOrgId,
            brandId: state.activeBrandId,
            calendarPlanId: state.activePlanId,
            contentItemId,
            scheduledDate: dateStr,
            publishTime,
            sequencePosition: brandAssignments.length + 1,
            status: 'scheduled',
          };

          set((state) => ({
            assignments: [...state.assignments, newAssignment],
            contentItems: state.contentItems.map((item) =>
              item.id === contentItemId && item.status === 'draft'
                ? { ...item, status: 'scheduled' }
                : item
            ),
          }));
        }
        get().triggerAutoPushIfConfigured();
      },

      rescheduleItem: (assignmentId, newDateStr, newTime) => {
        set((state) => ({
          assignments: state.assignments.map((a) =>
            a.id === assignmentId
              ? {
                  ...a,
                  scheduledDate: newDateStr,
                  ...(newTime ? { publishTime: newTime } : {}),
                }
              : a
          ),
        }));
        get().triggerAutoPushIfConfigured();
      },

      unassignItem: (assignmentId) => {
        set((state) => {
          const assignment = state.assignments.find((a) => a.id === assignmentId);
          const remaining = state.assignments.filter((a) => a.id !== assignmentId);

          let counter = 1;
          const reindexed = remaining.map((a) => {
            if (a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId) {
              return { ...a, sequencePosition: counter++ };
            }
            return a;
          });

          return {
            assignments: reindexed,
            contentItems: state.contentItems.map((item) =>
              item.id === assignment?.contentItemId && item.status === 'scheduled'
                ? { ...item, status: 'ready' }
                : item
            ),
          };
        });
        get().triggerAutoPushIfConfigured();
      },

      reorderFeedAssignments: (activeAssignmentId, overAssignmentId) => {
        const state = get();
        const currentAssignments = state.assignments
          .filter((a) => a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId)
          .sort((a, b) => a.sequencePosition - b.sequencePosition);

        const oldIndex = currentAssignments.findIndex((a) => a.id === activeAssignmentId);
        const newIndex = currentAssignments.findIndex((a) => a.id === overAssignmentId);

        if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

        const reordered = [...currentAssignments];
        const [moved] = reordered.splice(oldIndex, 1);
        reordered.splice(newIndex, 0, moved);

        const updatedMap = new Map();
        reordered.forEach((item, index) => {
          updatedMap.set(item.id, index + 1);
        });

        set((state) => ({
          assignments: state.assignments.map((a) =>
            updatedMap.has(a.id) ? { ...a, sequencePosition: updatedMap.get(a.id) } : a
          ),
        }));
      },

      // Selectors
      getActiveBrand: () => {
        const state = get();
        if (!state.brands.length) return null;
        return state.brands.find((b) => b.id === state.activeBrandId) || state.brands[0];
      },

      getActivePlan: () => {
        const state = get();
        if (!state.plans.length) return null;
        return state.plans.find((p) => p.id === state.activePlanId) || state.plans[0];
      },

      getScheduledItems: () => {
        const state = get();
        if (!state.activeBrandId || !state.activePlanId) return [];

        const brandAssignments = state.assignments.filter(
          (a) => a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId
        );

        return brandAssignments
          .map((assignment) => {
            const item = state.contentItems.find((ci) => ci.id === assignment.contentItemId);
            if (!item) return null;
            return {
              ...item,
              assignment,
            };
          })
          .filter(Boolean);
      },

      getFeedItems: () => {
        const state = get();
        const scheduled = state.getScheduledItems();

        if (state.feedMode === 'publishing') {
          return [...scheduled].sort((a, b) => {
            if (a.assignment.scheduledDate !== b.assignment.scheduledDate) {
              return a.assignment.scheduledDate.localeCompare(b.assignment.scheduledDate);
            }
            return (a.assignment.sequencePosition || 0) - (b.assignment.sequencePosition || 0);
          });
        } else {
          return [...scheduled].sort((a, b) => {
            if (a.assignment.scheduledDate !== b.assignment.scheduledDate) {
              return b.assignment.scheduledDate.localeCompare(a.assignment.scheduledDate);
            }
            return (b.assignment.sequencePosition || 0) - (a.assignment.sequencePosition || 0);
          });
        }
      },

      cleanupCorruptItems: () => {
        set((state) => ({
          contentItems: state.contentItems.filter(
            (item) => item && item.title && item.title !== 'undefined' && item.title !== 'null'
          ),
        }));
      },

      getUnscheduledItems: () => {
        const state = get();
        if (!state.activeBrandId) return [];

        // All items that are scheduled in any calendar assignment for this brand
        const allScheduledItemIds = new Set(
          state.assignments
            .filter((a) => a.brandId === state.activeBrandId && a.scheduledDate)
            .map((a) => a.contentItemId)
        );

        return state.contentItems.filter((item) => {
          if (item.brandId !== state.activeBrandId) return false;
          // Filter out corrupt ghost items with missing or literal 'undefined' titles
          if (!item.title || item.title === 'undefined' || item.title === 'null') return false;
          // Filter out items already assigned in calendar
          if (allScheduledItemIds.has(item.id)) return false;
          // Filter out items explicitly marked scheduled
          if (item.status === 'scheduled') return false;
          return true;
        });
      },
    }),
    {
      name: 'delta_content_manager_store_v4',
      partialize: (state) => ({
        activeModule: state.activeModule,
        currentAgency: state.currentAgency,
        adminUser: state.adminUser,
        currentUser: state.currentUser,
        organizations: state.organizations,
        brands: state.brands,
        plans: state.plans,
        contentItems: state.contentItems,
        assignments: state.assignments,
        teamMembers: state.teamMembers,
        libraryAssets: state.libraryAssets,
        googleConfig: state.googleConfig,
        activeBrandId: state.activeBrandId,
        activePlanId: state.activePlanId,
        currentView: state.currentView,
        feedMode: state.feedMode,
      }),
    }
  )
);
