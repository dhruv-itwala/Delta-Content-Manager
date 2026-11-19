import express from 'express';
import { Membership } from '../models/Membership.js';
import { User } from '../models/User.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// Get all members for an organization or agency
router.get('/', async (req, res) => {
  try {
    const orgId = req.query.organizationId || req.agency?._id || req.user?._id;
    if (!orgId) {
      return res.status(400).json({ message: 'organizationId is required.' });
    }

    const members = await Membership.find({
      $or: [{ organizationId: orgId }, { agencyId: orgId }],
    })
      .populate('userId', 'name email avatar')
      .populate('brandAccess', 'name handle avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve team members.', error: error.message });
  }
});

// Create / Add a new member to an organization or agency
router.post(['/invite', '/create'], async (req, res) => {
  try {
    const { organizationId, name, email, password, role = 'designer', brandAccess = [] } = req.body;
    const orgId = organizationId || req.agency?._id || req.user?._id;

    if (!orgId || !email || !name) {
      return res.status(400).json({ message: 'Organization/Agency, name, and email are required.' });
    }

    let user = await User.findOne({ email });
    if (!user) {
      const tempPass = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
      user = await User.create({
        name,
        email,
        password: password || tempPass,
      });
    } else if (password) {
      user.password = password;
      await user.save();
    }

    const existingMembership = await Membership.findOne({
      $or: [
        { organizationId: orgId, userId: user._id },
        { agencyId: orgId, userId: user._id },
      ],
    });
    if (existingMembership) {
      return res.status(400).json({ message: 'User is already a member of this team.' });
    }

    const membership = await Membership.create({
      organizationId: orgId,
      agencyId: req.agency?._id,
      userId: user._id,
      role,
      brandAccess,
      status: 'active',
    });

    const populated = await Membership.findById(membership._id)
      .populate('userId', 'name email avatar')
      .populate('brandAccess', 'name handle avatar');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to invite team member.', error: error.message });
  }
});

// Update role, details, and brand permissions
router.patch('/:id', async (req, res) => {
  try {
    const { name, email, role, brandAccess } = req.body;
    const updates = {};
    if (role) updates.role = role;
    if (brandAccess !== undefined) updates.brandAccess = brandAccess;

    const membership = await Membership.findById(req.params.id);
    if (!membership) {
      return res.status(404).json({ message: 'Membership not found.' });
    }

    if (name || email) {
      if (membership.userId) {
        await User.findByIdAndUpdate(membership.userId, {
          ...(name && { name }),
          ...(email && { email }),
        });
      }
    }

    const updated = await Membership.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate('userId', 'name email avatar')
      .populate('brandAccess', 'name handle avatar');

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update membership.', error: error.message });
  }
});

// Remove a team member
router.delete('/:id', async (req, res) => {
  try {
    const membership = await Membership.findById(req.params.id);
    if (!membership) {
      return res.status(404).json({ message: 'Membership not found.' });
    }

    if (membership.role === 'owner') {
      return res.status(400).json({ message: 'Cannot remove organization owner.' });
    }

    await Membership.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Team member removed.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete membership.', error: error.message });
  }
});

export default router;

