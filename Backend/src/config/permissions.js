export const ROLES = Object.freeze({
  SUPERADMIN: 'superadmin',
  USER: 'user',
  BRAND_VIEWER: 'brand_viewer',
});

export const PLATFORM_CAPABILITIES = Object.freeze({
  MANAGE_USERS: 'platform:user:manage',
  APPROVE_USER: 'platform:user:approve',
  DELETE_USER: 'platform:user:delete',
  VIEW_AUDIT_LOGS: 'platform:audit:view',
});

export const TENANT_CAPABILITIES = Object.freeze({
  CREATE_BRAND: 'brand:create',
  DELETE_BRAND: 'brand:delete',
  EDIT_BRAND_SETTINGS: 'brand:settings:edit',
  VIEW_BRAND: 'brand:view',
  CREATE_DELIVERABLE: 'deliverable:create',
  EDIT_DELIVERABLE: 'deliverable:edit',
  DELETE_DELIVERABLE: 'deliverable:delete',
  VIEW_DELIVERABLE: 'deliverable:view',
  SCHEDULE_CONTENT: 'calendar:schedule',
  RESCHEDULE_CONTENT: 'calendar:reschedule',
  UNASSIGN_CONTENT: 'calendar:unassign',
  REORDER_FEED: 'feed:reorder',
});

export const ROLE_CAPABILITIES = Object.freeze({
  [ROLES.SUPERADMIN]: Object.values(PLATFORM_CAPABILITIES),
  [ROLES.USER]: Object.values(TENANT_CAPABILITIES),
  [ROLES.BRAND_VIEWER]: [
    TENANT_CAPABILITIES.VIEW_BRAND,
    TENANT_CAPABILITIES.VIEW_DELIVERABLE,
  ],
});

export function hasCapability(role, capability) {
  if (!role || !capability) return false;
  return ROLE_CAPABILITIES[role]?.includes(capability) === true;
}
