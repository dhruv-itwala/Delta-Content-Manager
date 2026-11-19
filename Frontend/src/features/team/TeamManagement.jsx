import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  UserPlus,
  Shield,
  Check,
  Trash2,
  Mail,
  User,
  Sparkles,
  Lock,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import styles from './TeamManagement.module.css';

export default function TeamManagement() {
  const navigate = useNavigate();
  const {
    teamMembers,
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    brands,
    currentUser,
    currentAgency,
    canManageTeam,
  } = usePlannerStore();

  useEffect(() => {
    if (canManageTeam && !canManageTeam()) {
      toast.error('Only Agency Owners can manage team members.');
      navigate('/dashboard', { replace: true });
    }
  }, [canManageTeam, navigate]);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [showEditPass, setShowEditPass] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'designer',
    brandAccess: [],
  });

  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'designer',
    brandAccess: [],
  });

  const [notice, setNotice] = useState('');

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.name || !createForm.email || !createForm.password) return;

    await addTeamMember({
      id: `member_${Date.now()}`,
      name: createForm.name.trim(),
      email: createForm.email.trim(),
      password: createForm.password,
      role: createForm.role,
      brandAccess: createForm.brandAccess,
      hasPassword: true,
      joinedAt: new Date().toISOString(),
    });

    setCreateForm({ name: '', email: '', password: '', role: 'designer', brandAccess: [] });
    setIsCreateOpen(false);
    setShowCreatePass(false);
    setNotice(`Created team member ${createForm.name} as ${createForm.role}!`);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleOpenEdit = (member) => {
    setEditingMember(member);
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      password: '',
      role: member.role || 'designer',
      brandAccess: member.brandAccess || [],
    });
    setShowEditPass(false);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;

    const updates = {
      name: editForm.name.trim(),
      email: editForm.email.trim(),
      role: editForm.role,
      brandAccess: editForm.brandAccess,
    };

    if (editForm.password && editForm.password.trim()) {
      updates.password = editForm.password.trim();
      updates.hasPassword = true;
    }

    await updateTeamMember(editingMember.id || editingMember._id, updates);
    setEditingMember(null);
    setShowEditPass(false);
    setNotice(`Updated ${editForm.name}'s profile and permissions!`);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleToggleBrandAccess = (brandId, isEdit = false) => {
    if (isEdit) {
      setEditForm((prev) => {
        const exists = prev.brandAccess.includes(brandId);
        return {
          ...prev,
          brandAccess: exists
            ? prev.brandAccess.filter((id) => id !== brandId)
            : [...prev.brandAccess, brandId],
        };
      });
    } else {
      setCreateForm((prev) => {
        const exists = prev.brandAccess.includes(brandId);
        return {
          ...prev,
          brandAccess: exists
            ? prev.brandAccess.filter((id) => id !== brandId)
            : [...prev.brandAccess, brandId],
        };
      });
    }
  };

  // Agency Owner is the root authority; team members are displayed with their actual role
  const ownerEmail = (currentAgency?.ownerEmail || '').toLowerCase();
  const isCurrentUserOwner =
    Boolean(currentUser?.isOwner) ||
    currentUser?.email?.toLowerCase() === ownerEmail ||
    currentUser?.role === 'Agency Owner' ||
    currentUser?.role === 'owner';

  const ownerEntry = {
    id: `owner_${currentAgency?._id || 'main'}`,
    name: currentAgency?.ownerName || 'Agency Owner',
    email: currentAgency?.ownerEmail || 'owner@agency.com',
    role: 'owner',
    brandAccess: [],
    isOwner: true,
    isSelf: isCurrentUserOwner,
  };

  const memberEntries = (teamMembers || [])
    .filter((m) => m.email?.toLowerCase() !== ownerEmail)
    .map((m) => {
      const isSelf = currentUser?.email?.toLowerCase() === m.email?.toLowerCase();
      return {
        ...m,
        role: m.role || 'viewer',
        isSelf,
        isOwner: false,
      };
    });

  const allMembers = [ownerEntry, ...memberEntries];

  return (
    <div className={styles.teamContainer}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>Visual Studio / Organization</div>
          <h1 className={styles.title}>Team Members & Permissions</h1>
          <p className={styles.subtitle}>
            Manage designer roles, client approvals, and granular brand workspace access.
          </p>
        </div>

        {canManageTeam() && (
          <button className={styles.inviteBtn} onClick={() => setIsCreateOpen(true)}>
            <UserPlus size={16} />
            <span>Create Team Member</span>
          </button>
        )}
      </div>

      {notice && (
        <div className={styles.statusAlert}>
          <Check size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Role Matrix Overview Cards */}
      <div className={styles.roleMatrixRow}>
        <div className={styles.roleCard}>
          <div className={styles.roleHeader}>
            <Shield size={16} className={styles.iconOwner} />
            <span className={styles.roleName}>Owner & Admin</span>
          </div>
          <p className={styles.roleDesc}>Full organization control, client billing, and unrestricted brand access.</p>
        </div>

        <div className={styles.roleCard}>
          <div className={styles.roleHeader}>
            <Sparkles size={16} className={styles.iconManager} />
            <span className={styles.roleName}>Content Manager</span>
          </div>
          <p className={styles.roleDesc}>Plans calendars, schedules deliverables, reorders feeds, and approves copy.</p>
        </div>

        <div className={styles.roleCard}>
          <div className={styles.roleHeader}>
            <Users size={16} className={styles.iconDesigner} />
            <span className={styles.roleName}>Designer</span>
          </div>
          <p className={styles.roleDesc}>Uploads assets to Content Library and submits deliverables for assigned brands.</p>
        </div>
      </div>

      {/* Members Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <h3 className={styles.tableTitle}>Active Team ({allMembers.length})</h3>
        </div>

        {allMembers.length === 0 ? (
          <div className={styles.emptyTable}>
            <Users size={36} className={styles.emptyIcon} />
            <p>No team members added yet.</p>
            <span>Create team accounts for your designers and managers to collaborate on multi-brand planning.</span>
            <button className={styles.emptyAddBtn} onClick={() => setIsCreateOpen(true)}>
              <UserPlus size={15} />
              <span>Create First Member</span>
            </button>
          </div>
        ) : (
          <div className={styles.membersList}>
            {allMembers.map((member) => (
              <div key={member.id || member._id} className={styles.memberRow}>
                <div className={styles.memberAvatar}>
                  {member.name ? member.name.charAt(0).toUpperCase() : 'M'}
                </div>

                <div className={styles.memberInfo}>
                  <div className={styles.memberNameRow}>
                    <span className={styles.memberName}>{member.name}</span>
                    {member.isSelf && <span className={styles.youBadge}>You</span>}
                  </div>
                  <span className={styles.memberEmail}>{member.email}</span>
                </div>

                <div className={styles.roleBadgeColumn}>
                  <span className={`${styles.rolePill} ${styles[`role_${member.role?.toLowerCase()}`] || ''}`}>
                    {member.role?.toUpperCase()}
                  </span>
                </div>

                <div className={styles.brandAccessColumn}>
                  <span className={styles.columnLabel}>Brand Access:</span>
                  {member.role === 'owner' || member.role === 'admin' || !member.brandAccess?.length ? (
                    <span className={styles.allBrandsBadge}>All Brands (Unrestricted)</span>
                  ) : (
                    <div className={styles.assignedBrandsList}>
                      {member.brandAccess.map((bId) => {
                        const b = brands.find((x) => x.id === bId || x._id === bId);
                        return b ? (
                          <span key={bId} className={styles.brandChip}>
                            {b.name}
                          </span>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>

                {!member.isOwner && !member.isSelf && canManageTeam() && (
                  <div className={styles.actionGroup}>
                    <button
                      className={styles.editBtn}
                      onClick={() => handleOpenEdit(member)}
                      title="Edit member & password"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      className={styles.removeBtn}
                      onClick={() => removeTeamMember(member.id || member._id)}
                      title="Remove member"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Member Modal */}
      {isCreateOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsCreateOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Create Team Member</h3>
              <p className={styles.modalSub}>Set up profile credentials, login password, and brand permissions.</p>
            </div>

            <form onSubmit={handleCreateSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name</label>
                <div className={styles.inputWithIcon}>
                  <User size={15} className={styles.fieldIcon} />
                  <input
                    type="text"
                    required
                    placeholder="Alex Morgan"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Email Address (Login Username)</label>
                <div className={styles.inputWithIcon}>
                  <Mail size={15} className={styles.fieldIcon} />
                  <input
                    type="email"
                    required
                    placeholder="designer@agency.com"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Account Password</label>
                <div className={styles.inputWithIcon}>
                  <Lock size={15} className={styles.fieldIcon} />
                  <input
                    type={showCreatePass ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Create secure password (min 6 chars)"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.passToggleBtn}
                    onClick={() => setShowCreatePass(!showCreatePass)}
                    title={showCreatePass ? 'Hide password' : 'Show password'}
                  >
                    {showCreatePass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <span className={styles.inputHint}>This password allows the member to log into this agency workspace.</span>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Role & Permissions</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                  className={styles.select}
                >
                  <option value="admin">Admin (Manage Brands & Content)</option>
                  <option value="manager">Content Manager (Plan & Approve)</option>
                  <option value="designer">Designer (Upload & Edit Assets)</option>
                </select>
              </div>

              {createForm.role !== 'admin' && (
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    Brand Access Restrictions ({createForm.brandAccess.length} selected)
                  </label>
                  <p className={styles.brandHint}>
                    Leave blank to grant access to all current and future client brands.
                  </p>

                  <div className={styles.brandSelectionBox}>
                    {brands.length === 0 ? (
                      <span className={styles.noBrandsHint}>No brands created yet.</span>
                    ) : (
                      brands.map((b) => (
                        <label key={b.id || b._id} className={styles.brandCheckRow}>
                          <input
                            type="checkbox"
                            checked={createForm.brandAccess.includes(b.id || b._id)}
                            onChange={() => handleToggleBrandAccess(b.id || b._id)}
                          />
                          <span>{b.name}</span>
                          <span className={styles.checkHandle}>{b.handle}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn}>
                  <UserPlus size={15} />
                  <span>Create Team Member</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <div className={styles.modalOverlay} onClick={() => setEditingMember(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Edit Team Member</h3>
              <p className={styles.modalSub}>Update profile details, password, role, and brand permissions.</p>
            </div>

            <form onSubmit={handleEditSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name</label>
                <div className={styles.inputWithIcon}>
                  <User size={15} className={styles.fieldIcon} />
                  <input
                    type="text"
                    required
                    placeholder="Alex Morgan"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Email Address</label>
                <div className={styles.inputWithIcon}>
                  <Mail size={15} className={styles.fieldIcon} />
                  <input
                    type="email"
                    required
                    placeholder="member@agency.com"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Reset Password (Optional)</label>
                <div className={styles.inputWithIcon}>
                  <Lock size={15} className={styles.fieldIcon} />
                  <input
                    type={showEditPass ? 'text' : 'password'}
                    minLength={6}
                    placeholder="Leave blank to keep existing password"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.passToggleBtn}
                    onClick={() => setShowEditPass(!showEditPass)}
                    title={showEditPass ? 'Hide password' : 'Show password'}
                  >
                    {showEditPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <span className={styles.inputHint}>Enter a new password (min 6 chars) to reset it for this member.</span>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Role & Permissions</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className={styles.select}
                >
                  <option value="admin">Admin (Manage Brands & Content)</option>
                  <option value="manager">Content Manager (Plan & Approve)</option>
                  <option value="designer">Designer (Upload & Edit Assets)</option>
                </select>
              </div>

              {editForm.role !== 'admin' && (
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    Brand Access Restrictions ({editForm.brandAccess.length} selected)
                  </label>
                  <p className={styles.brandHint}>
                    Leave blank to grant access to all current and future client brands.
                  </p>

                  <div className={styles.brandSelectionBox}>
                    {brands.length === 0 ? (
                      <span className={styles.noBrandsHint}>No brands created yet.</span>
                    ) : (
                      brands.map((b) => (
                        <label key={b.id || b._id} className={styles.brandCheckRow}>
                          <input
                            type="checkbox"
                            checked={editForm.brandAccess.includes(b.id || b._id)}
                            onChange={() => handleToggleBrandAccess(b.id || b._id, true)}
                          />
                          <span>{b.name}</span>
                          <span className={styles.checkHandle}>{b.handle}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setEditingMember(null)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn}>
                  <Check size={15} />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
