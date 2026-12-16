import React from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Building2,
  Plus,
  Calendar,
  Layers,
  Settings,
  ArrowRight,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import { DashboardSkeleton } from '../../components/common/Skeletons';
import { resolveAvatarUrl } from '../../utils/mediaResolver';
import styles from './AgencyDashboard.module.css';

export default function AgencyDashboard() {
  const navigate = useNavigate();
  const {
    brands,
    contentItems,
    assignments,
    currentUser,
    isLoadingBrands,
    hasFetchedBrands,
    brandsError,
    fetchBrands,
    setActiveBrandId,
    deleteBrand,
    isOwner,
    canDeleteBrand,
    canEditBrandSettings,
  } = usePlannerStore();

  if (isLoadingBrands && !hasFetchedBrands && brands.length === 0) {
    return <DashboardSkeleton />;
  }

  const handleSelectBrand = (brand) => {
    setActiveBrandId(brand.id || brand._id);
    const slug = brand.slug || brand.handle?.replace(/^@/, '') || brand.id;
    navigate(`/${slug}/content-planner`);
  };

  const workspaceDisplayName = currentUser?.name ? `${currentUser.name}'s Brands` : 'My Brands';

  return (
    <div className={styles.dashboardContainer}>
      {/* Top Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.agencyBadge}>
            <Building2 size={13} />
            <span>Brand Workspace</span>
          </div>
          <h1 className={styles.title}>{workspaceDisplayName}</h1>
          <p className={styles.subtitle}>
            Overview of your brands, scheduled posts, and Instagram grid previews.
          </p>
        </div>

        {isOwner && isOwner() && (
          <button
            className={styles.onboardBtn}
            onClick={() => navigate('/brand-onboard')}
          >
            <Plus size={16} />
            <span>Onboard New Brand</span>
          </button>
        )}
      </div>

      {/* Overview Stat Strip */}
      {brandsError && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '12px 16px',
            marginBottom: 18,
            borderRadius: 12,
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <span>{brandsError}</span>
          <button
            type="button"
            onClick={() => fetchBrands && fetchBrands()}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: 'none',
              background: '#14213D',
              color: '#FFFFFF',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}
      <div className={styles.statsStrip}>
        <div className={styles.statBox}>
          <span className={styles.statNumber}>{brands.length}</span>
          <span className={styles.statLabel}>Client Brands</span>
        </div>
        <div className={styles.statBox}>
          <span className={styles.statNumber}>{contentItems.length}</span>
          <span className={styles.statLabel}>Total Deliverables</span>
        </div>
        <div className={styles.statBox}>
          <span className={styles.statNumber}>{assignments.length}</span>
          <span className={styles.statLabel}>Scheduled Posts</span>
        </div>
      </div>

      {/* Brands Grid Section */}
      <div className={styles.brandsSection}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Client Workspaces ({brands.length})</h2>
          <span className={styles.sectionSubtitle}>
            Select any client workspace to access its content calendar, deliverables tray, and sync settings.
          </span>
        </div>

        {brands.length === 0 ? (
          <div className={styles.emptyCard}>
            <div className={styles.emptyIconCircle}>
              <Sparkles size={28} />
            </div>
            <h3 className={styles.emptyTitle}>No Client Brands Added Yet</h3>
            <p className={styles.emptyDesc}>
              Welcome to your agency workspace! Get started by onboarding your first client brand to connect spreadsheets and plan content.
            </p>
            {isOwner && isOwner() && (
              <button
                className={styles.emptyActionBtn}
                onClick={() => navigate('/brand-onboard')}
              >
                <Plus size={16} />
                <span>Onboard First Client Brand</span>
              </button>
            )}
          </div>
        ) : (
          <div className={styles.brandsGrid}>
            {brands.map((brand) => {
              const brandContent = contentItems.filter((c) => c.brandId === brand.id || c.brandId === brand._id);
              const brandAssignments = assignments.filter((a) => a.brandId === brand.id || a.brandId === brand._id);
              const slug = brand.slug || brand.handle?.replace(/^@/, '') || brand.id;

              return (
                <div
                  key={brand.id || brand._id}
                  className={styles.brandCard}
                  onClick={() => handleSelectBrand(brand)}
                >
                  <div className={styles.brandCardHeader}>
                    <div className={styles.avatarWrapper}>
                      {brand.avatar ? (
                        <img
                          src={resolveAvatarUrl(brand.avatar, brand.handle)}
                          alt={brand.name}
                          className={styles.avatarImg}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            if (e.currentTarget.nextSibling) {
                              e.currentTarget.nextSibling.style.display = 'flex';
                            }
                          }}
                        />
                      ) : null}
                      <div
                        className={styles.avatarFallback}
                        style={{ display: brand.avatar ? 'none' : 'flex' }}
                      >
                        {(brand.name || 'B').charAt(0).toUpperCase()}
                      </div>
                    </div>
                    <div className={styles.brandMeta}>
                      <h3 className={styles.brandName}>{brand.name}</h3>
                      <span className={styles.brandHandle}>{brand.handle}</span>
                    </div>
                  </div>

                  {brand.tagline && (
                    <p className={styles.brandTagline}>{brand.tagline}</p>
                  )}

                  {/* <div className={styles.brandMetricsRow}>
                    <div className={styles.metricItem}>
                      <Layers size={13} />
                      <span>{brandContent.length} Deliverables</span>
                    </div>
                    <div className={styles.metricItem}>
                      <Calendar size={13} />
                      <span>{brandAssignments.length} Scheduled</span>
                    </div>
                  </div> */}

                  <div className={styles.cardFooter}>
                    <div className={styles.syncStatusTag}>
                      {brand.brandEmail ? (
                        <>
                          <CheckCircle2 size={12} className={styles.greenIcon} />
                          <span>{brand.brandEmail}</span>
                        </>
                      ) : (
                        <>
                          <Clock size={12} className={styles.mutedIcon} />
                          <span>{brand.isOwner === false ? 'View Only' : 'No Brand Email'}</span>
                        </>
                      )}
                    </div>

                    <div className={styles.actionGroup}>
                      {canDeleteBrand && canDeleteBrand() && (
                        <button
                          type="button"
                          className={styles.settingsIconBtn}
                          style={{ color: '#dc2626' }}
                          title="Delete Brand"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (window.confirm(`Are you sure you want to delete brand "${brand.name}"?`)) {
                              const toastId = toast.loading('Deleting brand...');
                              await deleteBrand(brand._id || brand.id || brand.slug);
                              toast.success(`Brand "${brand.name}" deleted.`, { id: toastId });
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                      {canEditBrandSettings && canEditBrandSettings() && (
                        <button
                          type="button"
                          className={styles.settingsIconBtn}
                          title="Brand Settings"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveBrandId(brand.id || brand._id);
                            navigate(`/${slug}/setting`);
                          }}
                        >
                          <Settings size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.launchBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectBrand(brand);
                        }}
                      >
                        <span>Open Planner</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

