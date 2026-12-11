import mongoose from 'mongoose';
import { Brand } from '../models/Brand.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ROLES, PLATFORM_CAPABILITIES, TENANT_CAPABILITIES, hasCapability } from '../config/permissions.js';

/**
 * Resolves the list of brand ObjectIds accessible to the authenticated principal.
 * - Approved users can access brands they own (ownerId) AND brands where brandEmail matches their email.
 * - Pending users can ONLY access brands where brandEmail matches their email (read-only viewer).
 * - Superadmins can access all active brands on platform paths.
 */
export async function getAccessibleBrandIds(principal, req = null) {
  if (!principal) return [];

  if (req && req._accessibleBrandIds) {
    return req._accessibleBrandIds;
  }

  let brandIds = [];

  try {
    if (principal.role === ROLES.SUPERADMIN || principal.type === 'superadmin') {
      brandIds = await Brand.find({ isActive: true, isDeleting: { $ne: true } }).distinct('_id');
    } else {
      const userId = principal.userId || principal._id || principal.id;
      const userEmail = (principal.email || '').trim().toLowerCase();
      const orClauses = [];

      if (principal.status === 'approved' && userId && mongoose.isValidObjectId(userId)) {
        orClauses.push({ ownerId: new mongoose.Types.ObjectId(userId) });
      }
      if (userEmail) {
        orClauses.push({ brandEmail: userEmail });
      }

      if (orClauses.length > 0) {
        brandIds = await Brand.find({
          $or: orClauses,
          isActive: true,
          isDeleting: { $ne: true },
        }).distinct('_id');
      }
    }
  } catch (error) {
    console.error('[TenantIsolation] Error resolving accessible brands:', error.message);
    brandIds = [];
  }

  if (req) {
    req._accessibleBrandIds = brandIds;
  }

  return brandIds;
}

/**
 * Enforces that the authenticated user possesses the specified tenant capability.
 */
export const requireCapability = (capability) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const userRole = req.user.role;
    if (!userRole) {
      return res.status(403).json({ success: false, message: 'Forbidden: No role assigned.' });
    }

    if (userRole === ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Platform Superadmins cannot operate on user workspace endpoints directly.',
      });
    }

    const resolvedCap = TENANT_CAPABILITIES[capability] || capability;

    if (!hasCapability(userRole, resolvedCap)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Missing required capability (${resolvedCap}).`,
      });
    }

    // If user is accessing a brand via brandEmail (not ownerId), block write capabilities
    const writeCapabilities = new Set([
      TENANT_CAPABILITIES.DELETE_BRAND,
      TENANT_CAPABILITIES.EDIT_BRAND_SETTINGS,
      TENANT_CAPABILITIES.CREATE_DELIVERABLE,
      TENANT_CAPABILITIES.EDIT_DELIVERABLE,
      TENANT_CAPABILITIES.DELETE_DELIVERABLE,
      TENANT_CAPABILITIES.SCHEDULE_CONTENT,
      TENANT_CAPABILITIES.RESCHEDULE_CONTENT,
      TENANT_CAPABILITIES.UNASSIGN_CONTENT,
      TENANT_CAPABILITIES.REORDER_FEED,
    ]);

    if (req.brand && writeCapabilities.has(resolvedCap)) {
      const isOwner = req.brand.ownerId && String(req.brand.ownerId) === String(req.user._id);
      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: Brand viewer access is read-only.',
        });
      }
    }

    next();
  };
};

/**
 * Enforces that the authenticated user possesses the specified platform capability (Superadmin only).
 */
export const requirePlatformCapability = (capability) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const userRole = req.user.role;
    const resolvedCap = PLATFORM_CAPABILITIES[capability] || capability;

    if (userRole !== ROLES.SUPERADMIN || !hasCapability(userRole, resolvedCap)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Platform Superadmin capability required.',
      });
    }

    next();
  };
};

/**
 * Resolves the target brand from params, body, or query, and verifies access.
 */
export const requireBrandWorkspace = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const targetIdOrSlug =
      req.params.brandId ||
      req.params.id ||
      req.body?.brandId ||
      req.query?.brandId;

    if (!targetIdOrSlug) {
      return res.status(400).json({ success: false, message: 'Brand identifier is required.' });
    }

    const query = mongoose.isValidObjectId(targetIdOrSlug)
      ? { $or: [{ _id: targetIdOrSlug }, { slug: targetIdOrSlug }, { handle: targetIdOrSlug }] }
      : { $or: [{ slug: targetIdOrSlug }, { handle: targetIdOrSlug }] };

    const brand = await Brand.findOne(query);
    if (!brand || !brand.isActive || brand.isDeleting) {
      return res.status(404).json({ success: false, message: 'Brand workspace not found.' });
    }

    const accessibleIds = await getAccessibleBrandIds(req.user, req);
    const hasAccess = accessibleIds.some((id) => String(id) === String(brand._id));

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to access this brand workspace.',
      });
    }

    req.brand = brand;
    req.brandId = brand._id;
    next();
  } catch (error) {
    console.error('[TenantIsolation] Brand verification error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to verify brand workspace access.' });
  }
};

export const requireBrandContext = requireBrandWorkspace;

/**
 * Verifies ownership/access for a ContentItem before update or delete.
 */
export const requireDeliverableOwnership = async (req, res, next) => {
  try {
    const deliverableId = req.params.id || req.params.deliverableId || req.body?.contentItemId;
    if (!deliverableId || !mongoose.isValidObjectId(deliverableId)) {
      return res.status(400).json({ success: false, message: 'Valid Deliverable ID is required.' });
    }

    const deliverable = await ContentItem.findById(deliverableId);
    if (!deliverable) {
      return res.status(404).json({ success: false, message: 'Deliverable not found.' });
    }

    const accessibleIds = await getAccessibleBrandIds(req.user, req);
    const hasAccess = accessibleIds.some((id) => String(id) === String(deliverable.brandId));

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Deliverable belongs to an unauthorized brand workspace.',
      });
    }

    const brand = await Brand.findById(deliverable.brandId).select('ownerId isActive isDeleting');
    if (!brand || !brand.isActive || brand.isDeleting || String(brand.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the brand owner can modify or delete deliverables.',
      });
    }

    req.deliverable = deliverable;
    req.brandId = deliverable.brandId;
    next();
  } catch (error) {
    console.error('[TenantIsolation] Deliverable ownership check error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to verify deliverable ownership.' });
  }
};

/**
 * Verifies ownership/access for a CalendarPlan.
 */
export const requireCalendarOwnership = async (req, res, next) => {
  try {
    const calendarId = req.params.calendarId || req.params.id || req.body?.calendarPlanId;
    if (!calendarId || !mongoose.isValidObjectId(calendarId)) {
      return res.status(400).json({ success: false, message: 'Valid Calendar Plan ID is required.' });
    }

    const plan = await CalendarPlan.findById(calendarId);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Calendar plan not found.' });
    }

    const accessibleIds = await getAccessibleBrandIds(req.user, req);
    const hasAccess = accessibleIds.some((id) => String(id) === String(plan.brandId));

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Calendar plan belongs to an unauthorized brand workspace.',
      });
    }

    req.calendarPlan = plan;
    req.brandId = plan.brandId;
    next();
  } catch (error) {
    console.error('[TenantIsolation] Calendar ownership check error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to verify calendar ownership.' });
  }
};

/**
 * Verifies integrity between calendarPlanId, contentItemId, and brand ownership when scheduling.
 */
export const validateAssignmentIntegrity = async (req, res, next) => {
  try {
    const { calendarPlanId, contentItemId } = req.body;
    if (!calendarPlanId || !contentItemId) {
      return res.status(400).json({ success: false, message: 'calendarPlanId and contentItemId are required.' });
    }

    if (!mongoose.isValidObjectId(calendarPlanId) || !mongoose.isValidObjectId(contentItemId)) {
      return res.status(400).json({ success: false, message: 'Invalid calendarPlanId or contentItemId format.' });
    }

    const [plan, item] = await Promise.all([
      CalendarPlan.findById(calendarPlanId),
      ContentItem.findById(contentItemId),
    ]);

    if (!plan || !item) {
      return res.status(404).json({ success: false, message: 'Referenced calendar plan or content item not found.' });
    }

    if (String(plan.brandId) !== String(item.brandId)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Cross-brand assignment mismatch.',
      });
    }

    const brand = await Brand.findById(plan.brandId).select('ownerId isActive isDeleting');
    if (!brand || !brand.isActive || brand.isDeleting || String(brand.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the brand owner can schedule content.',
      });
    }

    req.calendarPlan = plan;
    req.deliverable = item;
    req.brandId = plan.brandId;
    next();
  } catch (error) {
    console.error('[TenantIsolation] Assignment integrity validation error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to validate assignment integrity.' });
  }
};

/**
 * Verifies ownership of an existing CalendarAssignment before modification.
 */
export const requireAssignmentOwnership = async (req, res, next) => {
  try {
    const assignmentId = req.params.id || req.params.assignmentId;
    if (!assignmentId || !mongoose.isValidObjectId(assignmentId)) {
      return res.status(400).json({ success: false, message: 'Valid Assignment ID is required.' });
    }

    const assignment = await CalendarAssignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Calendar assignment not found.' });
    }

    const brand = await Brand.findById(assignment.brandId).select('ownerId isActive isDeleting');
    if (!brand || !brand.isActive || brand.isDeleting || String(brand.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the brand owner can modify assignments.',
      });
    }

    req.assignment = assignment;
    req.brandId = assignment.brandId;
    next();
  } catch (error) {
    console.error('[TenantIsolation] Assignment ownership check error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to verify assignment ownership.' });
  }
};

/**
 * Validates batch reorder requests: all items must belong to the same brand owned by user.
 */
export const validateBatchReorderIntegrity = async (req, res, next) => {
  try {
    const items = req.body.items || req.body.assignments;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Items array is required for reordering.' });
    }

    const ids = items.map((i) => i.id || i._id).filter((id) => mongoose.isValidObjectId(id));
    if (ids.length !== items.length) {
      return res.status(400).json({ success: false, message: 'Invalid assignment IDs in reorder payload.' });
    }

    const dbAssignments = await CalendarAssignment.find({ _id: { $in: ids } });
    if (dbAssignments.length !== ids.length) {
      return res.status(404).json({ success: false, message: 'One or more assignments not found.' });
    }

    const brandIds = new Set(dbAssignments.map((a) => String(a.brandId)));
    if (brandIds.size !== 1) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Batch reorder cannot span multiple brands.',
      });
    }

    const targetBrandId = Array.from(brandIds)[0];
    const brand = await Brand.findById(targetBrandId).select('ownerId isActive isDeleting');
    if (!brand || !brand.isActive || brand.isDeleting || String(brand.ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the brand owner can reorder this feed.',
      });
    }

    next();
  } catch (error) {
    console.error('[TenantIsolation] Batch reorder validation error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to verify batch reorder permissions.' });
  }
};
