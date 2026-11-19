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
  Sparkles,
  LogIn,
  LogOut,
  Building2,
  LayoutDashboard,
} from 'lucide-react';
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
    openCreateBrand,
    currentAgency,
    currentUser,
    logoutAgency,
    logoutUser,
    getUserRole,
    canManageTeam,
    canEditBrandSettings,
    isOwner,
  } = usePlannerStore();

  const userRole = getUserRole ? getUserRole() : 'designer';
  const roleLabels = {
    owner: 'Owner',
    manager: 'Content Manager',
    designer: 'Designer',
  };
  const roleDisplay = roleLabels[userRole] || 'Team Member';

  const [isBrandDropdownOpen, setIsBrandDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const activeBrand = getActiveBrand();

  const agencyDisplayName =
    currentAgency?.agencyName || currentAgency?.name || 'Agency Workspace';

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
    logoutAgency();
    logoutUser();
    navigate('/dashboard');
  };

  const handleBrandSelect = (b) => {
    setActiveBrandId(b.id);
    setIsBrandDropdownOpen(false);
    const slug = b.slug || b.handle?.replace(/^@/, '') || b.id;
    // Keep user in current view type if in brand workspace
    if (location.pathname.includes('/deliverables')) {
      navigate(`/${slug}/deliverables`);
    } else if (location.pathname.includes('/setting')) {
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
        {!isSidebarCollapsed && (
          <div className={styles.logoBadge}>
            <Sparkles size={20} className={styles.logoIcon} />
          </div>
        )}
        {!isSidebarCollapsed && (
          <div className={styles.appTitle}>
            <span className={styles.studioName}>{agencyDisplayName}</span>
            <span className={styles.studioTag}>Workspace</span>
          </div>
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
              <img src={activeBrand.avatar} alt={activeBrand.name} className={styles.brandAvatar} />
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

            <button
              className={`${styles.navItem} ${isRouteActive('/deliverables') ? styles.activeNavItem : ''}`}
              onClick={() => navigate(`/${brandSlug}/deliverables`)}
              title="Monthly Deliverables"
            >
              <Layers size={18} className={styles.navIcon} />
              {!isSidebarCollapsed && <span>Deliverables</span>}
            </button>

            {canEditBrandSettings && canEditBrandSettings() && (
              <button
                className={`${styles.navItem} ${isRouteActive('/setting') ? styles.activeNavItem : ''}`}
                onClick={() => navigate(`/${brandSlug}/setting`)}
                title="Brand Settings"
              >
                <Settings size={18} className={styles.navIcon} />
                {!isSidebarCollapsed && <span>Setting</span>}
              </button>
            )}
          </>
        )}

        {/* AGENCY MANAGEMENT */}
        {!isSidebarCollapsed && <div className={styles.sectionLabel}>Agency Management</div>}

        <button
          className={`${styles.navItem} ${location.pathname === '/dashboard' ? styles.activeNavItem : ''}`}
          onClick={() => navigate('/dashboard')}
          title="All Brands Dashboard"
        >
          <LayoutDashboard size={18} className={styles.navIcon} />
          {!isSidebarCollapsed && <span>Dashboard</span>}
        </button>

        {canManageTeam && canManageTeam() && (
          <button
            className={`${styles.navItem} ${location.pathname === '/team' ? styles.activeNavItem : ''}`}
            onClick={() => navigate('/team')}
            title="Agency Team Members"
          >
            <Users size={18} className={styles.navIcon} />
            {!isSidebarCollapsed && <span>Team Members</span>}
          </button>
        )}
      </nav>

      {/* User Session Footer */}
      <div className={styles.sidebarFooter}>
        <div className={styles.userProfileCard}>
          <div className={styles.userAvatar}>
            {(currentUser?.name || currentAgency?.ownerName || agencyDisplayName || 'A')
              .charAt(0)
              .toUpperCase()}
          </div>
          {!isSidebarCollapsed && (
            <div className={styles.userInfo}>
              <div className={styles.userNameRow}>
                <span className={styles.userName}>
                  {currentUser?.name || currentAgency?.ownerName || 'Agency Owner'}
                </span>
                <span className={`${styles.rolePill} ${styles[`role_${userRole}`] || ''}`}>
                  {roleDisplay}
                </span>
              </div>
              <div className={styles.userEmail}>
                {currentUser?.email || currentAgency?.ownerEmail || 'Active Agency'}
              </div>
            </div>
          )}
          <button className={styles.logoutBtn} onClick={handleLogout} title="Sign Out">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
