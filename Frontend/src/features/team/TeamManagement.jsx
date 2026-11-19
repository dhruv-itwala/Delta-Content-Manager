import React, { useState } from 'react';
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
} from 'lucide-react';
import { usePlannerStore } from '../../store/usePlannerStore';
import styles from './TeamManagement.module.css';

export default function TeamManagement() {
  const {
    teamMembers,
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    brands,
    currentUser,
  } = usePlannerStore();

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    role: 'designer',
    brandAccess: [],
  });
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    role: 'designer',
    brandAccess: [],
  });

  const [notice, setNotice] = useState('');

  const handleInviteSubmit = (e) => {
    e.preventDefault();
    if (!inviteForm.name || !inviteForm.email) return;

    addTeamMember({
      id: `member_${Date.now()}`,
      name: inviteForm.name.trim(),
      email: inviteForm.email.trim(),
      role: inviteForm.role,
      brandAccess: inviteForm.brandAccess,
      joinedAt: new Date().toISOString(),
    });

    setInviteForm({ name: '', email: '', role: 'designer', brandAccess: [] });
    setIsInviteOpen(false);
    setNotice(`Invited ${inviteForm.name} as ${inviteForm.role}!`);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleOpenEdit = (member) => {
    setEditingMember(member);
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      role: member.role || 'designer',
      brandAccess: member.brandAccess || [],
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;
    await updateTeamMember(editingMember.id || editingMember._id, {
      name: editForm.name.trim(),
      email: editForm.email.trim(),
      role: editForm.role,
      brandAccess: editForm.brandAccess,
    });
    setEditingMember(null);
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
      setInviteForm((prev) => {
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

  // Combine currentUser + teamMembers
  const allMembers = [
    ...(currentUser
      ? [
          {
            id: 'current_user',
            name: currentUser.name || 'You',
            email: currentUser.email,
            role: 'owner',
            brandAccess: [],
            isSelf: true,
          },
        ]
      : []),
    ...teamMembers,
  ];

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

        <button className={styles.inviteBtn} onClick={() => setIsInviteOpen(true)}>
          <UserPlus size={16} />
          <span>Invite Member</span>
        </button>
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
            <span>Invite your designers and managers to collaborate on multi-brand planning.</span>
            <button className={styles.emptyAddBtn} onClick={() => setIsInviteOpen(true)}>
              <UserPlus size={15} />
              <span>Invite First Member</span>
            </button>
          </div>
        ) : (
          <div className={styles.membersList}>
            {allMembers.map((member) => (
              <div key={member.id} className={styles.memberRow}>
                <div className={styles.memberAvatar}>
                  {member.name.charAt(0).toUpperCase()}
                </div>

                <div className={styles.memberInfo}>
                  <div className={styles.memberNameRow}>
                    <span className={styles.memberName}>{member.name}</span>
                    {member.isSelf && <span className={styles.youBadge}>You</span>}
                  </div>
                  <span className={styles.memberEmail}>{member.email}</span>
                </div>

                <div className={styles.roleBadgeColumn}>
                  <span className={`${styles.rolePill} ${styles[`role_${member.role}`]}`}>
                    {member.role.toUpperCase()}
                  </span>
                </div>

                <div className={styles.brandAccessColumn}>
                  <span className={styles.columnLabel}>Brand Access:</span>
                  {member.role === 'owner' || member.role === 'admin' || !member.brandAccess?.length ? (
                    <span className={styles.allBrandsBadge}>All Brands (Unrestricted)</span>
                  ) : (
                    <div className={styles.assignedBrandsList}>
                      {member.brandAccess.map((bId) => {
                        const b = brands.find((x) => x.id === bId);
                        return b ? (
                          <span key={bId} className={styles.brandChip}>
                            {b.name}
                          </span>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>

                {!member.isSelf && (
                  <div className={styles.actionGroup}>
                    <button
                      className={styles.editBtn}
                      onClick={() => handleOpenEdit(member)}
                      title="Edit member"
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

      {/* Invite Member Modal */}
      {isInviteOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsInviteOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Invite Team Member</h3>
              <p className={styles.modalSub}>Assign role and client brand workspace permissions.</p>
            </div>

            <form onSubmit={handleInviteSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name</label>
                <div className={styles.inputWithIcon}>
                  <User size={15} className={styles.fieldIcon} />
                  <input
                    type="text"
                    required
                    placeholder="Alex Morgan"
                    value={inviteForm.name}
                    onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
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
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Role & Permissions</label>
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                  className={styles.select}
                >
                  <option value="admin">Admin (Manage Brands & Content)</option>
                  <option value="manager">Content Manager (Plan & Approve)</option>
                  <option value="designer">Designer (Upload & Edit Assets)</option>
                  <option value="viewer">Viewer (Read-Only)</option>
                </select>
              </div>

              {inviteForm.role !== 'admin' && (
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    Brand Access Restrictions ({inviteForm.brandAccess.length} selected)
                  </label>
                  <p className={styles.brandHint}>
                    Leave blank to grant access to all current and future client brands.
                  </p>

                  <div className={styles.brandSelectionBox}>
                    {brands.length === 0 ? (
                      <span className={styles.noBrandsHint}>No brands created yet.</span>
                    ) : (
                      brands.map((b) => (
                        <label key={b.id} className={styles.brandCheckRow}>
                          <input
                            type="checkbox"
                            checked={inviteForm.brandAccess.includes(b.id)}
                            onChange={() => handleToggleBrandAccess(b.id)}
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
                  onClick={() => setIsInviteOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn}>
                  <UserPlus size={15} />
                  <span>Send Invitation</span>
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
              <p className={styles.modalSub}>Update profile details, role, and brand permissions.</p>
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
                <label className={styles.label}>Role & Permissions</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className={styles.select}
                >
                  <option value="admin">Admin (Manage Brands & Content)</option>
                  <option value="manager">Content Manager (Plan & Approve)</option>
                  <option value="designer">Designer (Upload & Edit Assets)</option>
                  <option value="viewer">Viewer (Read-Only)</option>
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
                        <label key={b.id} className={styles.brandCheckRow}>
                          <input
                            type="checkbox"
                            checked={editForm.brandAccess.includes(b.id)}
                            onChange={() => handleToggleBrandAccess(b.id, true)}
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

