import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '../services/api';

let activeMonthRequestToken = 0;
let brandsFetchPromise = null;
let lastMonthFetchKey = '';
let lastMonthFetchAt = 0;

export const usePlannerStore = create(
  persist(
    (set, get) => ({
      // Active Module Routing
      activeModule: 'planner', // 'planner' | 'library' | 'instagram' | 'team' | 'settings' | 'admin'
      setActiveModule: (module) => set({ activeModule: module }),

      // User Authentication (Google Login + Admin Approval)
      currentUser: null,
      pendingUser: null,
      isAuthenticating: false,
      setAuthenticating: (isAuthenticating) => set({ isAuthenticating }),
      setCurrentUser: (user) => set({ currentUser: user, pendingUser: null }),
      setPendingUser: (user) => set({ pendingUser: user, currentUser: null }),
      logoutUser: async () => {
        activeMonthRequestToken += 1;
        brandsFetchPromise = null;
        try {
          await api.auth.logout();
        } catch {}
        try {
          localStorage.removeItem('delta_user_token');
          localStorage.removeItem('delta_user_refresh_token');
        } catch {}
        set({
          currentUser: null,
          pendingUser: null,
          isAuthenticating: false,
          activeBrandId: null,
          activePlanId: null,
          brands: [],
          plans: [],
          contentItems: [],
          assignments: [],
          hasFetchedBrands: false,
          isLoadingBrands: false,
          isLoadingMonthData: false,
          isSavingContent: false,
          isDeletingBrand: false,
          brandsError: null,
          monthDataError: null,
        });
      },

      // Role & Brand Viewer Permission Helpers
      getUserRole: () => {
        const state = get();
        const user = state.currentUser;
        if (!user) return 'brand_viewer';
        const activeBrand = state.brands?.find(
          (b) => b.id === state.activeBrandId || b._id === state.activeBrandId
        );
        if (activeBrand && activeBrand.isOwner === false) return 'brand_viewer';
        if (user.status === 'approved') return 'owner';
        return 'brand_viewer';
      },
      isOwner: () => get().getUserRole() === 'owner',
      canManageTeam: () => false,
      canEditBrandSettings: () => get().getUserRole() === 'owner',
      canDeleteBrand: () => get().getUserRole() === 'owner',
      canSchedule: () => get().getUserRole() === 'owner',
      canCreateContent: () => get().currentUser?.status === 'approved' && get().getUserRole() === 'owner',
      canDeleteContent: () => get().getUserRole() === 'owner',
      isReadOnly: () => get().getUserRole() !== 'owner',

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

      // Clean Data entities (Fetched dynamically from MongoDB Backend)
      organizations: [],
      brands: [],
      plans: [],
      contentItems: [],
      assignments: [],

      // Team Members
      teamMembers: [],
      fetchTeamMembers: async () => {
        const agency = get().currentAgency;
        const agId = agency?.agencyId || agency?._id;
        if (!agId) return;
        try {
          const res = await api.agency.getTeamMembers(agId);
          if (res.data?.teamMembers) {
            set({ teamMembers: res.data.teamMembers });
          }
        } catch (err) {
          console.warn('Failed to fetch team members from backend:', err?.message);
        }
      },
      addTeamMember: async (member) => {
        const agency = get().currentAgency;
        const agId = agency?.agencyId || agency?._id;
        set((state) => ({ teamMembers: [member, ...state.teamMembers] }));
        if (agId) {
          try {
            const res = await api.agency.addTeamMember(agId, member);
            if (res.data?.teamMembers) {
              set({ teamMembers: res.data.teamMembers });
            }
          } catch (err) {
            console.warn('Failed to persist team member to backend:', err?.message);
          }
        }
      },
      updateTeamMember: async (id, updates) => {
        const agency = get().currentAgency;
        const agId = agency?.agencyId || agency?._id;
        set((state) => ({
          teamMembers: state.teamMembers.map((m) =>
            m.id === id || m._id === id ? { ...m, ...updates } : m
          ),
        }));
        if (agId) {
          try {
            const res = await api.agency.updateTeamMember(agId, id, updates);
            if (res.data?.teamMembers) {
              set({ teamMembers: res.data.teamMembers });
            }
          } catch (err) {
            console.warn('Failed to update team member in backend:', err?.message);
          }
        }
      },
      removeTeamMember: async (id) => {
        const agency = get().currentAgency;
        const agId = agency?.agencyId || agency?._id;
        set((state) => ({
          teamMembers: state.teamMembers.filter((m) => m.id !== id && m._id !== id),
        }));
        if (agId) {
          try {
            const res = await api.agency.removeTeamMember(agId, id);
            if (res.data?.teamMembers) {
              set({ teamMembers: res.data.teamMembers });
            }
          } catch (err) {
            console.warn('Failed to delete team member from backend:', err?.message);
          }
        }
      },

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
      editorDraft: null,
      postReadyItemId: null,
      isCreateBrandOpen: false,
      isImportModalOpen: false,
      isSheetSyncModalOpen: false,
      sheetSyncTab: 'pull', // 'pull' | 'push'
      openSheetSyncModal: (mode = 'pull') => set({ isSheetSyncModalOpen: true, sheetSyncTab: mode }),
      closeSheetSyncModal: () => set({ isSheetSyncModalOpen: false }),
      setSheetSyncTab: (tab) => set({ sheetSyncTab: tab }),

      // Google Sheet Automatic Background Synchronization & Loading/Error State
      isAutoSyncing: false,
      isLoadingMonthData: false,
      isSavingContent: false,
      isDeletingBrand: false,
      brandsError: null,
      monthDataError: null,
      clearErrors: () => set({ brandsError: null, monthDataError: null }),
      autoSyncStatus: '',
      autoSyncError: '',
      autoSyncBrandSheet: async (targetBrandId = null, options = {}) => {
        const state = get();
        const brandId = targetBrandId || state.activeBrandId;
        const brand = state.brands.find(
          (b) => b.id === brandId || b._id === brandId || b.slug === brandId
        );
        if (!brand || !brand.googleSheetLink) return;

        set({ isAutoSyncing: true, autoSyncError: '' });

        try {
          const month = options.month !== undefined ? options.month : state.currentDate.getMonth();
          const year = options.year !== undefined ? options.year : state.currentDate.getFullYear();

          const res = await api.google.autoSync({
            brandId: brand._id || brand.id,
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

            const currentAssignments = [...get().assignments];
            const currentContentItems = [...get().contentItems];

            const updatedContentItems = [...currentContentItems];
            const updatedAssignments = [...currentAssignments];

            for (let idx = 0; idx < validRows.length; idx++) {
              const row = validRows[idx];

              // 1. Check if deliverable already exists
              let matchIdx = -1;

              // A. Match by exact deliverableId if present
              if (row.deliverableId) {
                matchIdx = updatedContentItems.findIndex(
                  (ci) => String(ci._id || ci.id) === String(row.deliverableId)
                );
              }

              // B. Match by Google Drive URL if present
              if (matchIdx < 0 && (row.mediaUrl || row.rawLink)) {
                const targetLink = row.mediaUrl || row.rawLink;
                matchIdx = updatedContentItems.findIndex(
                  (ci) =>
                    ci.rawLink === targetLink ||
                    ci.media?.some((m) => m.url === targetLink)
                );
              }

              // C. Match by existing assignment on scheduledDate for this brand & month
              if (matchIdx < 0 && row.scheduledDate) {
                const existingAssignment = currentAssignments.find((a) => {
                  const matchBrand =
                    a.brandId === brand.id ||
                    a.brandId === brand.id?.toString() ||
                    a.brandId === brand._id;
                  return matchBrand && a.scheduledDate === row.scheduledDate;
                });
                if (existingAssignment) {
                  const targetCId = String(
                    existingAssignment.contentItemId?._id || existingAssignment.contentItemId
                  );
                  matchIdx = updatedContentItems.findIndex(
                    (ci) => String(ci._id || ci.id) === targetCId
                  );
                }
              }

              // D. Match by exact title if not a synthetic ghost name
              if (
                matchIdx < 0 &&
                row.title &&
                !/^(Reel|Post|Carousel)\s+\d{4}-\d{2}-\d{2}/i.test(row.title)
              ) {
                matchIdx = updatedContentItems.findIndex((ci) => {
                  const matchBrand =
                    ci.brandId === brand.id ||
                    ci.brandId === brand.id?.toString() ||
                    ci.brandId === brand._id;
                  return (
                    matchBrand &&
                    ci.title?.trim().toLowerCase() === row.title.trim().toLowerCase()
                  );
                });
              }

              if (matchIdx >= 0) {
                // Existing deliverable found: Update in-place without duplicating
                const existingItem = updatedContentItems[matchIdx];
                const isAssigned = Boolean(row.scheduledDate);
                const updatedItem = {
                  ...existingItem,
                  status: isAssigned ? 'assigned' : 'unassigned',
                  ...(row.caption ? { caption: row.caption } : {}),
                  ...(row.hashtags?.length ? { hashtags: row.hashtags } : {}),
                };
                updatedContentItems[matchIdx] = updatedItem;

                // Ensure assignment exists if date is specified
                if (row.scheduledDate) {
                  const itemIdStr = String(existingItem._id || existingItem.id);
                  const assignIdx = updatedAssignments.findIndex((a) => {
                    const matchBrand =
                      a.brandId === brand.id ||
                      a.brandId === brand.id?.toString() ||
                      a.brandId === brand._id;
                    const aCId = String(a.contentItemId?._id || a.contentItemId);
                    return matchBrand && (aCId === itemIdStr || a.scheduledDate === row.scheduledDate);
                  });

                  if (assignIdx >= 0) {
                    updatedAssignments[assignIdx] = {
                      ...updatedAssignments[assignIdx],
                      contentItemId: updatedItem,
                      scheduledDate: row.scheduledDate,
                      status: 'assigned',
                    };
                  } else {
                    const newAssign = {
                      id: `assign_${Date.now()}_${idx}`,
                      organizationId: brand.organizationId || state.activeOrgId,
                      brandId: brand.id,
                      calendarPlanId: targetPlan.id,
                      contentItemId: updatedItem,
                      scheduledDate: row.scheduledDate,
                      publishTime: '12:00',
                      sequencePosition: updatedAssignments.length + 1,
                      status: 'assigned',
                    };
                    updatedAssignments.push(newAssign);
                  }
                }
              } else {
                // Truly new item created externally in Google Sheet
                const itemId =
                  row.deliverableId || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                const isAssigned = Boolean(row.scheduledDate);
                const newItem = {
                  id: itemId,
                  organizationId: brand.organizationId || state.activeOrgId,
                  brandId: brand.id,
                  calendarPlanId: targetPlan.id,
                  month,
                  year,
                  title: row.title || `Post ${idx + 1}`,
                  contentType: row.contentType || 'single',
                  status: isAssigned ? 'assigned' : 'unassigned',
                  suggestedDate: row.scheduledDate || null,
                  platform: 'instagram',
                  caption: row.caption || '',
                  hashtags: row.hashtags || [],
                  media: row.mediaUrl
                    ? [{ url: row.mediaUrl, type: row.contentType === 'reel' ? 'video' : 'image', isCover: true }]
                    : [],
                  createdAt: new Date().toISOString(),
                };

                try {
                  const res = await api.content.create(newItem);
                  if (res.data?.data?._id) {
                    newItem.id = res.data.data._id;
                    newItem._id = res.data.data._id;
                  }
                } catch (e) {
                  console.warn('[Sync Item Backend Notice]', e.message);
                }

                updatedContentItems.push(newItem);

                if (row.scheduledDate) {
                  const newAssign = {
                    id: `assign_${Date.now()}_${idx}`,
                    organizationId: brand.organizationId || state.activeOrgId,
                    brandId: brand.id,
                    calendarPlanId: targetPlan.id,
                    contentItemId: newItem,
                    scheduledDate: row.scheduledDate,
                    publishTime: '12:00',
                    sequencePosition: updatedAssignments.length + 1,
                    status: 'assigned',
                  };
                  try {
                    await api.assignments.schedule({
                      ...newAssign,
                      contentItemId: newItem._id || newItem.id,
                    });
                  } catch (e) {}
                  updatedAssignments.push(newAssign);
                }
              }
            }

            // Purge corrupt synthetic ghost duplicates (e.g. "Reel 2026-11-20") if real items exist
            const hasRealTitledItems = updatedContentItems.some(
              (ci) => !/^(Reel|Post|Carousel)\s+\d{4}-\d{2}-\d{2}/i.test(ci.title)
            );
            const cleanedContentItems = hasRealTitledItems
              ? updatedContentItems.filter((ci) => {
                  const isGhost = /^(Reel|Post|Carousel)\s+\d{4}-\d{2}-\d{2}/i.test(ci.title);
                  if (isGhost) {
                    // Try to delete ghost item in background from MongoDB
                    if (ci._id) api.content.delete(ci._id).catch(() => {});
                    return false;
                  }
                  return true;
                })
              : updatedContentItems;

            // Deduplicate items in store by ID and title
            const seenIds = new Set();
            const seenTitles = new Set();
            const dedupedContentItems = [];

            for (const it of cleanedContentItems) {
              const idStr = String(it._id || it.id);
              const titleKey = `${it.brandId}_${it.month}_${it.year}_${it.title?.trim().toLowerCase()}`;
              if (!seenIds.has(idStr) && !seenTitles.has(titleKey)) {
                seenIds.add(idStr);
                seenTitles.add(titleKey);
                dedupedContentItems.push(it);
              }
            }

            // Deduplicate assignments by contentItemId and scheduledDate
            const seenAssignDates = new Set();
            const dedupedAssignments = [];
            for (const a of updatedAssignments) {
              const cId = String(a.contentItemId?._id || a.contentItemId || '');
              const key = `${a.brandId}_${a.scheduledDate}_${cId}`;
              if (!seenAssignDates.has(key)) {
                seenAssignDates.add(key);
                dedupedAssignments.push(a);
              }
            }

            set((prev) => ({
              contentItems: dedupedContentItems,
              assignments: dedupedAssignments,
              brands: prev.brands.map((b) =>
                b.id === brand.id || b._id === brand.id
                  ? {
                      ...b,
                      lastSyncedFromSheetAt: new Date().toISOString(),
                      sheetSyncStatus: 'synced',
                    }
                  : b
              ),
              isAutoSyncing: false,
              autoSyncStatus: `🟢 Auto-synced ${validRows.length} posts with Google Sheet tab "${tabName}"!`,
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
        const brand =
          state.brands.find((b) => b.id === brandId || b._id === brandId || b.slug === brandId) ||
          state.getActiveBrand();
        if (!brand || !brand.googleSheetLink) return null;

        set({ isPushingToSheet: true });

        const monthNames = [
          'January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const month = state.currentDate ? state.currentDate.getMonth() : new Date().getMonth();
        const year = state.currentDate ? state.currentDate.getFullYear() : new Date().getFullYear();
        const tabName = forcedTab || `${monthNames[month]} ${year}`;

        const brandIdStr = String(brand._id || brand.id || '');
        const activeBrandIdStr = String(state.activeBrandId || '');

        // Map all scheduled assignments for this brand
        const allBrandAssignments = state.assignments
          .filter((a) => {
            const aBrandStr = String(a.brandId?._id || a.brandId || '');
            const matchBrand = !aBrandStr || aBrandStr === brandIdStr || aBrandStr === activeBrandIdStr;
            return matchBrand && a.scheduledDate;
          })
          .map((a) => {
            const cId = String(a.contentItemId?._id || a.contentItemId || '');
            const item =
              state.contentItems.find((ci) => String(ci._id || ci.id) === cId) ||
              (typeof a.contentItemId === 'object' && a.contentItemId?.title ? a.contentItemId : { title: 'Post' });
            return {
              scheduledDate: a.scheduledDate,
              contentItemId: item,
            };
          });

        // Prefer month-scoped assignments, fallback to all brand assignments
        const monthAssignments = allBrandAssignments.filter((a) => {
          const parts = (a.scheduledDate || '').split('-');
          if (parts.length >= 2) {
            const aY = parseInt(parts[0], 10);
            const aM = parseInt(parts[1], 10) - 1;
            return aM === month && aY === year;
          }
          return false;
        });

        const assignmentsToSend = monthAssignments.length > 0 ? monthAssignments : allBrandAssignments;

        try {
          const res = await api.google.write({
            brandId: brand._id || brand.id,
            sheetUrl: brand.googleSheetLink,
            serviceAccount: brand.googleServiceAccountJson,
            tabName,
            assignments: assignmentsToSend,
            brandName: brand.name,
          });

          const json = res.data;
          if (json?.success) {
            set((prev) => ({
              isPushingToSheet: false,
              lastSheetPushResult: json.data,
              brands: prev.brands.map((b) =>
                b.id === brand.id || b._id === brand.id || b.slug === brand.id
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
            throw new Error(json?.message || 'Failed to update Google Sheet.');
          }
        } catch (err) {
          console.warn('[Real-Time Push To Google Sheet Notice]', err.message);
          set({ isPushingToSheet: false });
          throw err;
        }
      },

      // Helper to automatically trigger real-time push whenever content changes
      triggerAutoPushIfConfigured: () => {
        const state = get();
        const brand = state.getActiveBrand();
        if (brand?.googleSheetLink) {
          if (window._autoPushTimeout) clearTimeout(window._autoPushTimeout);
          window._autoPushTimeout = setTimeout(() => {
            get().pushToGoogleSheet().catch((e) => {
              console.warn('[Auto-Push Debounce Error]', e.message);
            });
          }, 400);
        }
      },

      // Filters & Search
      searchQuery: '',
      contentTypeFilter: 'all',
      statusFilter: 'all',

      // Brand Operations
      hasFetchedBrands: false,
      isLoadingBrands: false,
      fetchBrands: async () => {
        if (brandsFetchPromise) {
          return brandsFetchPromise;
        }
        set({ isLoadingBrands: true, brandsError: null });
        brandsFetchPromise = (async () => {
          try {
            const res = await api.brands.getAll();
            if (res.data?.data && Array.isArray(res.data.data)) {
              const backendBrands = res.data.data.map((b) => ({
                ...b,
                id: b._id || b.id,
                slug: b.slug || b.handle?.replace(/^@/, '') || b.name?.toLowerCase().replace(/[^a-z0-9]/g, '-'),
              }));

              // Deduplicate brands
              const seenBrandIds = new Set();
              const uniqueBrands = [];
              for (const b of backendBrands) {
                const bId = String(b.id);
                if (!seenBrandIds.has(bId)) {
                  seenBrandIds.add(bId);
                  uniqueBrands.push(b);
                }
              }

              // Filter brands if user has restricted brandAccess
              const currentUser = get().currentUser;
              let visibleBrands = uniqueBrands;
              if (
                currentUser &&
                !currentUser.isOwner &&
                Array.isArray(currentUser.brandAccess) &&
                currentUser.brandAccess.length > 0
              ) {
                const allowedSet = new Set(currentUser.brandAccess.map(String));
                visibleBrands = uniqueBrands.filter(
                  (b) => allowedSet.has(String(b.id)) || allowedSet.has(String(b._id))
                );
              }

              set((state) => ({
                brands: visibleBrands,
                hasFetchedBrands: true,
                isLoadingBrands: false,
                brandsError: null,
                activeBrandId: visibleBrands.some(
                  (b) => b.id === state.activeBrandId || b._id === state.activeBrandId || b.slug === state.activeBrandId
                )
                  ? state.activeBrandId
                  : visibleBrands[0]?.id || null,
              }));
            } else {
              set({ hasFetchedBrands: true, isLoadingBrands: false, brandsError: null });
            }
          } catch (e) {
            set({
              hasFetchedBrands: true,
              isLoadingBrands: false,
              brandsError: e?.response?.data?.message || e?.message || 'Failed to load brand workspaces',
            });
          } finally {
            brandsFetchPromise = null;
          }
        })();
        return brandsFetchPromise;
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

      fetchMonthData: async (brandId, month, year) => {
        if (!brandId) return;
        const requestToken = ++activeMonthRequestToken;
        set({ isLoadingMonthData: true, monthDataError: null });
        try {
          const state = get();
          const m = month !== undefined ? month : (state.currentDate ? state.currentDate.getMonth() : new Date().getMonth());
          const y = year !== undefined ? year : (state.currentDate ? state.currentDate.getFullYear() : new Date().getFullYear());

          const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December',
          ];

          // 1. Resolve or create plan for this brand & month
          let targetPlan = state.plans.find(
            (p) => (p.brandId === brandId || p.brandId === brandId.toString()) && p.month === m && p.year === y
          );

          if (!targetPlan) {
            const planData = {
              brandId,
              organizationId: state.activeOrgId,
              title: `${monthNames[m]} ${y}`,
              month: m,
              year: y,
              status: 'active',
            };
            try {
              const res = await api.calendars.create(planData);
              if (res.data?.success && res.data.data) {
                targetPlan = {
                  ...res.data.data,
                  id: res.data.data._id || res.data.data.id,
                };
              }
            } catch (e) {
              // offline or fallback
            }
            if (!targetPlan) {
              targetPlan = {
                id: `plan_${brandId}_${y}_${m}`,
                ...planData,
              };
            }
            if (requestToken !== activeMonthRequestToken) return;
            set((prev) => ({
              plans: [...prev.plans.filter((p) => p.id !== targetPlan.id), targetPlan],
              activePlanId: targetPlan.id,
            }));
          } else {
            set({ activePlanId: targetPlan.id });
          }

          // 2 & 3. Fetch deliverables and calendar assignments in parallel
          const currentKey = `${brandId}_${m}_${y}`;
          if (currentKey === lastMonthFetchKey && Date.now() - lastMonthFetchAt < 10000) {
            return;
          }
          lastMonthFetchKey = currentKey;
          lastMonthFetchAt = Date.now();

          const [contentSettled, assignmentsSettled] = await Promise.allSettled([
            api.brands.getContent(brandId, { month: m, year: y }),
            api.assignments.getAll({ brandId, month: m, year: y }),
          ]);

          if (requestToken !== activeMonthRequestToken) return;

          if (contentSettled.status === 'fulfilled') {
            const res = contentSettled.value;
            if (res.data?.data && Array.isArray(res.data.data)) {
              const fetchedItems = res.data.data.map((item) => ({
                ...item,
                id: item._id || item.id,
              }));

              const seenIds = new Set();
              const seenTitles = new Set();
              const uniqueFetched = [];

              for (const it of fetchedItems) {
                const idStr = String(it._id || it.id);
                const titleKey = `${it.brandId}_${it.month}_${it.year}_${it.title}`;
                if (!seenIds.has(idStr) && !seenTitles.has(titleKey)) {
                  seenIds.add(idStr);
                  seenTitles.add(titleKey);
                  uniqueFetched.push(it);
                }
              }

              set((prev) => {
                const otherItems = prev.contentItems.filter(
                  (ci) =>
                    (ci.brandId !== brandId && ci.brandId !== brandId.toString()) ||
                    ci.month !== m ||
                    ci.year !== y
                );
                return { contentItems: [...otherItems, ...uniqueFetched] };
              });
            }
          } else {
            const e = contentSettled.reason;
            console.warn('[Fetch Month Content Warning]', e?.message);
            set({ monthDataError: e?.response?.data?.message || e?.message || 'Failed to load month content' });
          }

          if (assignmentsSettled.status === 'fulfilled') {
            const res = assignmentsSettled.value;
            if (res.data?.data && Array.isArray(res.data.data)) {
              const fetchedAssignments = res.data.data.map((a) => ({
                ...a,
                id: a._id || a.id,
              }));
              set((prev) => {
                const mStr = String(m + 1).padStart(2, '0');
                const prefix = `${y}-${mStr}`;
                const seenAIds = new Set();
                const seenContentIds = new Set();
                const uniqueAssignments = [];

                for (const a of fetchedAssignments) {
                  const aId = String(a._id || a.id);
                  const cId = String(a.contentItemId?._id || a.contentItemId);
                  if (!seenAIds.has(aId) && !seenContentIds.has(cId)) {
                    seenAIds.add(aId);
                    seenContentIds.add(cId);
                    uniqueAssignments.push(a);
                  }
                }

                const otherAssignments = prev.assignments.filter(
                  (a) =>
                    (a.brandId !== brandId && a.brandId !== brandId.toString()) ||
                    !a.scheduledDate ||
                    !a.scheduledDate.startsWith(prefix)
                );
                return { assignments: [...otherAssignments, ...uniqueAssignments] };
              });
            }
          } else {
            console.warn('[Fetch Month Assignments Warning]', assignmentsSettled.reason?.message);
          }
        } finally {
          if (requestToken === activeMonthRequestToken) {
            set({ isLoadingMonthData: false });
          }
        }
      },

      setActiveBrandId: (brandId) => {
        const state = get();
        set({
          activeBrandId: brandId,
          selectedContentId: null,
          isEditorOpen: false,
        });

        const d = state.currentDate || new Date();
        get().fetchMonthData(brandId, d.getMonth(), d.getFullYear());
      },

      setActivePlanId: (planId) => set({ activePlanId: planId }),
      setCurrentView: (view) => set({ currentView: view }),
      setFeedMode: (mode) => set({ feedMode: mode }),
      setCurrentDate: (date) => {
        set({ currentDate: date });
        const state = get();
        if (state.activeBrandId) {
          get().fetchMonthData(state.activeBrandId, date.getMonth(), date.getFullYear());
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
          editorDraft: null,
        });
      },

      openEditorWithDraft: (draft) => {
        set({
          selectedContentId: null,
          isEditorOpen: true,
          editorDraft: draft || null,
        });
      },

      closeEditor: () => {
        set({
          selectedContentId: null,
          isEditorOpen: false,
          editorDraft: null,
        });
      },

      openPostReady: (contentId) => set({ postReadyItemId: contentId }),
      closePostReady: () => set({ postReadyItemId: null }),

      openCreateBrand: () => set({ isCreateBrandOpen: true }),
      closeCreateBrand: () => set({ isCreateBrandOpen: false }),
      openImportModal: () => set({ isImportModalOpen: true }),
      closeImportModal: () => set({ isImportModalOpen: false }),

      // Content Operations
      createContentItem: async (itemData) => {
        const state = get();
        const d = state.currentDate || new Date();
        const month = itemData.month !== undefined ? itemData.month : d.getMonth();
        const year = itemData.year !== undefined ? itemData.year : d.getFullYear();
        const planId = itemData.calendarPlanId || state.activePlanId;

        const payload = {
          organizationId: state.activeOrgId,
          brandId: state.activeBrandId,
          calendarPlanId: planId,
          month,
          year,
          title: itemData.title || 'Untitled Deliverable',
          contentType: itemData.contentType || 'single',
          status: itemData.status || 'ready',
          platform: 'instagram',
          caption: itemData.caption || '',
          hashtags: itemData.hashtags || [],
          suggestedDate: itemData.suggestedDate || '',
          media: itemData.media?.length
            ? itemData.media
            : [
                {
                  url: itemData.mediaUrl || '',
                  type: 'image',
                  isCover: true,
                },
              ],
        };

        let savedItem = null;
        try {
          const res = await api.content.create(payload);
          if (res.data?.data) {
            savedItem = {
              ...res.data.data,
              id: res.data.data._id || res.data.data.id,
            };
          }
        } catch (e) {
          console.error('[Create Content API Error]', e);
          const errorMsg =
            e.response?.data?.error ||
            e.response?.data?.message ||
            e.message ||
            'Failed to save deliverable to database.';
          throw new Error(errorMsg);
        }

        const newItem = savedItem;

        set((s) => ({
          contentItems: [newItem, ...s.contentItems],
        }));

        return newItem;
      },

      updateContentItem: async (itemId, updates) => {
        try {
          await api.content.update(itemId, updates);
        } catch (e) {
          console.warn('[Update Content API Notice]', e.message);
        }

        set((state) => ({
          contentItems: state.contentItems.map((item) =>
            item.id === itemId || item._id === itemId
              ? { ...item, ...updates, updatedAt: new Date().toISOString() }
              : item
          ),
        }));
        get().triggerAutoPushIfConfigured();
      },

      deleteContentItem: async (itemId) => {
        try {
          await api.content.delete(itemId);
        } catch (e) {
          console.warn('[Delete Content API Notice]', e.message);
        }

        set((state) => ({
          contentItems: state.contentItems.filter((i) => i.id !== itemId && i._id !== itemId),
          assignments: state.assignments.filter((a) => a.contentItemId !== itemId && a.contentItemId?._id !== itemId),
          selectedContentId: state.selectedContentId === itemId ? null : state.selectedContentId,
          isEditorOpen: state.selectedContentId === itemId ? false : state.isEditorOpen,
        }));
        get().triggerAutoPushIfConfigured();
      },

      // Scheduling & Assignment Operations
      scheduleItem: async (contentItemId, dateStr, publishTime = '12:00') => {
        const state = get();
        if (!state.activeBrandId || !state.activePlanId) return;

        const payload = {
          organizationId: state.activeOrgId,
          brandId: state.activeBrandId,
          calendarPlanId: state.activePlanId,
          contentItemId,
          scheduledDate: dateStr,
          publishTime,
        };

        let savedAssignment = null;
        try {
          const res = await api.assignments.schedule(payload);
          if (res.data?.data) {
            savedAssignment = {
              ...res.data.data,
              id: res.data.data._id || res.data.data.id,
            };
          }
        } catch (e) {
          console.warn('[Schedule API Notice]', e.message);
        }

        const existingIndex = state.assignments.findIndex(
          (a) =>
            (a.contentItemId === contentItemId || a.contentItemId?._id === contentItemId) &&
            a.calendarPlanId === state.activePlanId
        );

        const brandAssignments = state.assignments.filter(
          (a) => a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId
        );

        if (existingIndex >= 0) {
          const updated = [...state.assignments];
          updated[existingIndex] = {
            ...updated[existingIndex],
            ...(savedAssignment || {}),
            scheduledDate: dateStr,
            publishTime,
            status: 'assigned',
          };
          set({ assignments: updated });
        } else {
          const newAssignment = savedAssignment || {
            id: `assign_${Date.now()}`,
            organizationId: state.activeOrgId,
            brandId: state.activeBrandId,
            calendarPlanId: state.activePlanId,
            contentItemId,
            scheduledDate: dateStr,
            publishTime,
            sequencePosition: brandAssignments.length + 1,
            status: 'assigned',
          };

          set((s) => ({
            assignments: [...s.assignments, newAssignment],
            contentItems: s.contentItems.map((item) =>
              String(item.id || item._id) === String(contentItemId)
                ? { ...item, status: 'assigned' }
                : item
            ),
          }));
        }
        get().triggerAutoPushIfConfigured();
      },

      rescheduleItem: async (assignmentId, newDateStr, newTime) => {
        try {
          await api.assignments.reschedule(assignmentId, {
            scheduledDate: newDateStr,
            ...(newTime ? { publishTime: newTime } : {}),
          });
        } catch (e) {
          console.warn('[Reschedule API Notice]', e.message);
        }

        set((state) => ({
          assignments: state.assignments.map((a) =>
            a.id === assignmentId || a._id === assignmentId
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

      unassignItem: async (assignmentId) => {
        try {
          await api.assignments.unassign(assignmentId);
        } catch (e) {
          console.warn('[Unassign API Notice]', e.message);
        }

        set((state) => {
          const assignment = state.assignments.find((a) => a.id === assignmentId || a._id === assignmentId);
          const remaining = state.assignments.filter((a) => a.id !== assignmentId && a._id !== assignmentId);

          let counter = 1;
          const reindexed = remaining.map((a) => {
            if (a.brandId === state.activeBrandId && a.calendarPlanId === state.activePlanId) {
              return { ...a, sequencePosition: counter++ };
            }
            return a;
          });

          const targetContentId = String(assignment?.contentItemId?._id || assignment?.contentItemId || '');

          return {
            assignments: reindexed,
            contentItems: state.contentItems.map((item) =>
              String(item._id || item.id) === targetContentId
                ? { ...item, status: 'unassigned' }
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
        if (!state.activeBrandId) return [];

        const d = state.currentDate || new Date();
        const mStr = String(d.getMonth() + 1).padStart(2, '0');
        const monthPrefix = `${d.getFullYear()}-${mStr}`;

        const seenScheduledContent = new Set();
        const brandAssignments = state.assignments.filter((a) => {
          const matchBrand =
            a.brandId === state.activeBrandId ||
            a.brandId === state.activeBrandId?.toString() ||
            a.brandId?._id === state.activeBrandId;
          const matchDate = a.scheduledDate && a.scheduledDate.startsWith(monthPrefix);
          if (!matchBrand || !matchDate) return false;

          const cId = String(a.contentItemId?._id || a.contentItemId || '');
          if (seenScheduledContent.has(cId)) return false;
          seenScheduledContent.add(cId);
          return true;
        });

        return brandAssignments
          .map((assignment) => {
            const cId = String(assignment.contentItemId?._id || assignment.contentItemId || '');
            const item =
              state.contentItems.find((ci) => String(ci._id || ci.id) === cId) ||
              (typeof assignment.contentItemId === 'object' && assignment.contentItemId?.title
                ? assignment.contentItemId
                : null);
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

        // Instagram feed reverse order: newest post on top-left (Tile 1), pushing older posts down/right
        return [...scheduled].sort((a, b) => {
          const dateDiff = (b.assignment?.scheduledDate || '').localeCompare(a.assignment?.scheduledDate || '');
          if (dateDiff !== 0) return dateDiff;
          return (b.assignment?.sequencePosition || 0) - (a.assignment?.sequencePosition || 0);
        });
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

        const d = state.currentDate || new Date();
        const currentMonth = d.getMonth();
        const currentYear = d.getFullYear();

        // All items that are scheduled in any calendar assignment for this brand
        const allScheduledItemIds = new Set(
          state.assignments
            .filter(
              (a) =>
                (a.brandId === state.activeBrandId ||
                  a.brandId === state.activeBrandId?.toString() ||
                  a.brandId?._id === state.activeBrandId) &&
                a.scheduledDate
            )
            .map((a) => String(a.contentItemId?._id || a.contentItemId || ''))
        );

        const seenUnscheduledKeys = new Set();
        return state.contentItems.filter((item) => {
          const itemBrandId = String(item.brandId?._id || item.brandId || '');
          const targetBrandId = String(state.activeBrandId?._id || state.activeBrandId || '');
          if (itemBrandId !== targetBrandId) return false;

          // Scope deliverables strictly to the currently selected month and year
          if (item.month !== undefined && item.year !== undefined) {
            if (item.month !== currentMonth || item.year !== currentYear) return false;
          }

          // Filter out corrupt ghost items with missing or literal 'undefined' titles
          if (!item.title || item.title === 'undefined' || item.title === 'null') return false;

          // Filter out items already assigned in calendar
          const itemIdStr = String(item._id || item.id || '');
          if (allScheduledItemIds.has(itemIdStr)) return false;

          // Filter out items explicitly marked assigned or scheduled
          if (item.status === 'assigned' || item.status === 'scheduled') return false;

          // Filter out synthetic ghost duplicates e.g. "Reel 2026-11-20" if real items exist
          if (/^(Reel|Post|Carousel)\s+\d{4}-\d{2}-\d{2}/i.test(item.title)) {
            return false;
          }

          // Deduplicate identical items in tray
          const dedupeKey = `${item.title}_${item.contentType}`;
          if (seenUnscheduledKeys.has(itemIdStr) || seenUnscheduledKeys.has(dedupeKey)) return false;
          seenUnscheduledKeys.add(itemIdStr);
          seenUnscheduledKeys.add(dedupeKey);

          return true;
        });
      },
    }),
    {
      name: 'delta_content_manager_store_v6',
      partialize: (state) => ({
        currentUser: state.currentUser,
        pendingUser: state.pendingUser,
        activeBrandId: state.activeBrandId,
      }),
    }
  )
);
