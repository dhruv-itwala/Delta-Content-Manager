import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Calendar,
  Layers,
  Users,
  Settings,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  LogOut,
  LayoutDashboard,
  TrendingUp,
} from 'lucide-react';
import DeltaLogo from '../../components/common/DeltaLogo';
import { resolveAvatarUrl } from '../../utils/mediaResolver';
import { usePlannerStore } from '../../store/usePlannerStore';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    getActiveBrand,
    isSidebarCollapsed,
    toggleSidebar,
    currentUser,
    logoutUser,
    getUserRole,
    canEditBrandSettings,
    isOwner,
  } = usePlannerStore();

  const userRole = getUserRole ? getUserRole() : 'brand_viewer';
  const roleLabels = {
    owner: 'Owner',
    brand_viewer: 'Brand Viewer',
  };
  const roleDisplay = roleLabels[userRole] || 'Viewer';

  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const dropdownRef = useRef(null);
  const activeBrand = getActiveBrand();

  useEffect(() => {
    setAvatarLoadError(false);
  }, [currentUser?.avatar]);

  const workspaceDisplayName = currentUser?.name || 'Delta Studio';

  const brandSlug =
    activeBrand?.slug ||
    activeBrand?.handle?.replace(/^@/, '') ||
    activeBrand?.id ||
    'brand';

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsBrandDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate('/');
  };

  const handleBrandSelect = (b) => {
    setActiveBrandId(b.id);
    setIsBrandDropdownOpen(false);
    const slug = b.slug || b.handle?.replace(/^@/, '') || b.id;
    if (location.pathname.includes('/setting')) {
      navigate(`/${slug}/setting`);
    } else {
      navigate(`/${slug}/content-planner`);
    }
  };

  // Helper to determine active state
  const isRouteActive = (pattern) => {
    return location.pathname.includes(pattern);
  };

  return (
    <aside className={`${styles.sidebar} ${isSidebarCollapsed ? styles.collapsed : ''}`}>
      {/* App & Agency Branding */}
      <div className={styles.brandHeader}>
        {!isSidebarCollapsed ? (
          <DeltaLogo variant="full" size={32} />
        ) : (
          <DeltaLogo variant="icon" size={32} />
        )}
        <button
          className={styles.toggleBtn}
          onClick={toggleSidebar}
          title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isSidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Brand Switcher */}
      <div className={styles.brandSwitcherContainer} ref={dropdownRef}>
        {!isSidebarCollapsed && <div className={styles.sectionLabel}>Client Brands</div>}
        {activeBrand ? (
          <button
            className={styles.brandSelectorBtn}
            onClick={() => setIsBrandDropdownOpen(!isBrandDropdownOpen)}
            title={activeBrand.name}
          >
            {activeBrand.avatar ? (
              <img
                src={resolveAvatarUrl(activeBrand.avatar, activeBrand.handle)}
                alt={activeBrand.name}
                className={styles.brandAvatar}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className={styles.brandAvatarPlaceholder}
                style={{ backgroundColor: 'var(--charcoal, #252824)' }}
              >
                {activeBrand.name.charAt(0).toUpperCase()}
              </div>
            )}
            {!isSidebarCollapsed && (
              <div className={styles.brandMeta}>
                <div className={styles.brandNameRow}>
                  <span className={styles.brandName}>{activeBrand.name}</span>
                </div>
                <span className={styles.brandHandle}>{activeBrand.handle}</span>
              </div>
            )}
            {!isSidebarCollapsed && <ChevronDown size={14} className={styles.brandCaret} />}
          </button>
        ) : (
          <button
            className={styles.noBrandBtn}
            onClick={() => navigate('/brand-onboard')}
            title="Onboard New Brand"
          >
            <Plus size={16} />
            {!isSidebarCollapsed && <span>Add Client Brand</span>}
          </button>
        )}

        {/* Dropdown Menu */}
        {isBrandDropdownOpen && (
          <div className={styles.brandDropdownMenu}>
            <div className={styles.dropdownHeader}>Switch Brand Workspace</div>
            <div className={styles.brandList}>
              {brands.map((b) => (
                <button
                  key={b.id}
                  className={`${styles.brandOption} ${b.id === activeBrandId ? styles.activeOption : ''}`}
                  onClick={() => handleBrandSelect(b)}
                >
                  {b.avatar ? (
                    <img src={b.avatar} alt={b.name} className={styles.optionAvatar} />
                  ) : (
                    <div
                      className={styles.brandAvatarPlaceholder}
                      style={{
                        backgroundColor: 'var(--charcoal, #252824)',
                        width: 28,
                        height: 28,
                      }}
                    >
                      {b.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className={styles.optionInfo}>
                    <div className={styles.optionName}>{b.name}</div>
                    <div className={styles.optionHandle}>{b.handle}</div>
                  </div>
                  {b.id === activeBrandId && <Check size={16} className={styles.checkIcon} />}
                </button>
              ))}
            </div>
            {isOwner && isOwner() && (
              <div className={styles.dropdownFooter}>
                <button
                  className={styles.addBrandBtn}
                  onClick={() => {
                    navigate('/brand-onboard');
                    setIsBrandDropdownOpen(false);
                  }}
                >
                  <Plus size={14} />
                  <span>Onboard New Brand</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className={styles.navMenu}>
        {/* BRAND WORKSPACE (Only shown when active brand exists) */}
        {activeBrand && (
          <>
            {!isSidebarCollapsed && <div className={styles.sectionLabel}>Brand Workspace</div>}

            <button
              className={`${styles.navItem} ${isRouteActive('/content-planner') ? styles.activeNavItem : ''}`}
              onClick={() => navigate(`/${brandSlug}/content-planner`)}
              title="Content Planner"
            >
              <Calendar size={18} className={styles.navIcon} />
              {!isSidebarCollapsed && <span>Content Planner</span>}
            </button>

            {canEditBrandSettings && canEditBrandSettings() && (
              <button
                className={`${styles.navItem} ${isRouteActive('/setting') ? styles.activeNavItem : ''}`}
                onClick={() => navigate(`/${brandSlug}/setting`)}
                title="Brand Settings"
              >
                <Settings size={18} className={styles.navIcon} />
                {!isSidebarCollapsed && <span>Settings</span>}
              </button>
            )}
          </>
        )}

        {/* WORKSPACE */}
        {!isSidebarCollapsed && <div className={styles.sectionLabel}>Workspace</div>}

        <button
          className={`${styles.navItem} ${location.pathname === '/dashboard' ? styles.activeNavItem : ''}`}
          onClick={() => navigate('/dashboard')}
          title="All Brands Dashboard"
        >
          <LayoutDashboard size={18} className={styles.navIcon} />
          {!isSidebarCollapsed && <span>Dashboard</span>}
        </button>

        <button
          className={`${styles.navItem} ${location.pathname === '/trends' ? styles.activeNavItem : ''}`}
          onClick={() => navigate('/trends')}
          title="Latest Trends, Hashtags & AI Suggestions"
        >
          <TrendingUp size={18} className={styles.navIcon} />
          {!isSidebarCollapsed && <span>Trends & AI</span>}
        </button>
      </nav>

      {/* User Session Footer */}
      <div className={styles.sidebarFooter}>
        <div className={styles.userProfileCard}>
          {currentUser?.avatar && !avatarLoadError ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.name || 'User'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarLoadError(true)}
              className={styles.userAvatar}
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div className={styles.userAvatar}>
              {(currentUser?.name || currentUser?.email || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          {!isSidebarCollapsed && (
            <div className={styles.userInfo}>
              <div className={styles.userNameRow}>
                <span className={styles.userName}>{currentUser?.name || 'User'}</span>
                <span className={`${styles.rolePill} ${styles[`role_${userRole}`] || ''}`}>
                  {roleDisplay}
                </span>
              </div>
              <div className={styles.userEmail}>{currentUser?.email || ''}</div>
            </div>
          )}
          <button className={styles.logoutBtn} onClick={handleLogout} title="Sign Out">
            <LogOut size={15} />
          </button>
        </div>

        {!isSidebarCollapsed && (
          <div
            style={{
              marginTop: 8,
              textAlign: 'center',
              fontSize: '0.68rem',
              color: 'rgba(240, 240, 255, 0.58)',
              lineHeight: 1.35,
            }}
          >
            Designed &amp; Developed by{' '}
            <a
              href="https://smcreatives.in/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#9146FF', fontWeight: 700, textDecoration: 'none' }}
            >
              SM CREATIVES
            </a>
          </div>
        )}
      </div>
    </aside>
  );
}
