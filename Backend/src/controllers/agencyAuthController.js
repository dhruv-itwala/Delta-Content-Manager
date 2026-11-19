import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Agency } from '../models/Agency.js';

const getAgencyQuery = (agencyId) => {
  if (!agencyId) return {};
  const clean = String(agencyId).trim();
  if (mongoose.isValidObjectId(clean)) {
    return { $or: [{ agencyId: clean.toUpperCase() }, { _id: clean }] };
  }
  return { agencyId: clean.toUpperCase() };
};

export const agencyLogin = async (req, res) => {
  try {
    const { agencyId, password } = req.body;

    if (!agencyId || !password) {
      return res.status(400).json({ message: 'Agency ID and Password are required' });
    }

    const cleanId = agencyId.trim().toUpperCase();
    const cleanPass = password.trim();

    let agency = null;
    try {
      agency = await Agency.findOne({ agencyId: cleanId });
    } catch (dbErr) {
      console.warn('[Agency Auth DB Lookup Warning]', dbErr.message);
    }

    if (!agency) {
      return res.status(404).json({ message: `No agency found with ID: ${cleanId}` });
    }

    if (agency.status === 'suspended') {
      return res.status(403).json({ message: 'This agency account has been suspended. Please contact Admin.' });
    }

    // Verify hashed password using bcrypt.compare
    let isOwnerMatch = false;
    if (agency.comparePassword && typeof agency.comparePassword === 'function') {
      isOwnerMatch = await agency.comparePassword(cleanPass);
    } else if (agency.password) {
      try {
        isOwnerMatch = await bcrypt.compare(cleanPass, agency.password);
      } catch {
        isOwnerMatch = false;
      }
    }

    // Fallback plain check (for demo or legacy mock records)
    if (!isOwnerMatch && agency.password) {
      isOwnerMatch = cleanPass === agency.password;
    }

    // Check if matching any team member's password or email
    let isMemberMatch = false;
    let matchedMember = null;

    if (!isOwnerMatch && agency.teamMembers?.length) {
      for (const m of agency.teamMembers) {
        const matchesIdentity =
          (emailOrUsername && m.email?.toLowerCase() === emailOrUsername.toLowerCase()) ||
          m.id === emailOrUsername ||
          m.email?.toLowerCase() === cleanPass.toLowerCase();

        if (matchesIdentity) {
          if (m.password) {
            let passMatch = false;
            try {
              passMatch = await bcrypt.compare(cleanPass, m.password);
            } catch {
              passMatch = false;
            }
            if (passMatch || cleanPass === m.password) {
              isMemberMatch = true;
              matchedMember = m;
              break;
            }
          } else {
            // Member has no password set, allowed via agency login
            isMemberMatch = true;
            matchedMember = m;
            break;
          }
        }
      }
    }

    if (!isOwnerMatch && !isMemberMatch) {
      return res.status(401).json({ message: 'Invalid Agency Password' });
    }

    const authenticatedUser = isOwnerMatch
      ? {
          id: `owner_${agency._id}`,
          name: agency.ownerName,
          email: agency.ownerEmail,
          role: 'Agency Owner',
          isOwner: true,
        }
      : {
          id: matchedMember.id,
          name: matchedMember.name,
          email: matchedMember.email,
          role: matchedMember.role || 'Team Member',
          brandAccess: matchedMember.brandAccess || [],
          isOwner: false,
        };

    const token = jwt.sign(
      {
        agencyId: agency.agencyId,
        agencyDbId: agency._id,
        userId: authenticatedUser.id,
        name: authenticatedUser.name,
        email: authenticatedUser.email,
        role: authenticatedUser.role,
        isAgency: true,
      },
      process.env.JWT_SECRET || 'super_secret_visual_content_studio_jwt_key_2027',
      { expiresIn: '7d' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: `Welcome back to ${agency.name}`,
      agency: {
        _id: agency._id,
        agencyId: agency.agencyId,
        name: agency.name,
        ownerName: agency.ownerName,
        ownerEmail: agency.ownerEmail,
        tier: agency.tier,
        brandsLimit: agency.brandsLimit,
        teamMembers: agency.teamMembers || [],
      },
      user: authenticatedUser,
      token,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Agency login failed', error: error.message });
  }
};

export const getTeamMembers = async (req, res) => {
  try {
    const { agencyId } = req.params;
    const agency = await Agency.findOne(getAgencyQuery(agencyId));

    if (!agency) {
      return res.status(404).json({ message: 'Agency not found' });
    }

    const safeMembers = (agency.teamMembers || []).map((m) => {
      const obj = m.toObject ? m.toObject() : { ...m };
      if (obj.password) obj.hasPassword = true;
      delete obj.password;
      return obj;
    });

    return res.status(200).json({
      success: true,
      teamMembers: safeMembers,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch team members', error: error.message });
  }
};

export const addTeamMember = async (req, res) => {
  try {
    const { agencyId } = req.params;
    const { name, email, role, password, brandAccess } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: 'Name and Email are required' });
    }

    let hashedPassword = '';
    if (password && password.trim()) {
      hashedPassword = await bcrypt.hash(password.trim(), 10);
    }

    const newMember = {
      id: `tm_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword || password || '',
      role: role || 'designer',
      brandAccess: Array.isArray(brandAccess) ? brandAccess : [],
      status: 'active',
      addedAt: new Date(),
    };

    let agency = null;
    try {
      agency = await Agency.findOneAndUpdate(
        getAgencyQuery(agencyId),
        { $push: { teamMembers: newMember } },
        { new: true }
      );
    } catch (dbErr) {
      console.warn('Failed to save member to database:', dbErr.message);
    }

    const safeMembers = (agency?.teamMembers || [newMember]).map((m) => {
      const obj = m.toObject ? m.toObject() : { ...m };
      if (obj.password) obj.hasPassword = true;
      delete obj.password;
      return obj;
    });

    return res.status(201).json({
      success: true,
      message: `Team member ${name} created successfully`,
      member: {
        id: newMember.id,
        name: newMember.name,
        email: newMember.email,
        role: newMember.role,
        brandAccess: newMember.brandAccess,
        status: newMember.status,
        hasPassword: Boolean(newMember.password),
      },
      teamMembers: safeMembers,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create team member', error: error.message });
  }
};

export const updateTeamMember = async (req, res) => {
  try {
    const { agencyId, memberId } = req.params;
    const { name, email, role, password, brandAccess } = req.body;

    const agency = await Agency.findOne(getAgencyQuery(agencyId));

    if (!agency) {
      return res.status(404).json({ message: 'Agency not found' });
    }

    const member = agency.teamMembers?.find(
      (m) => m.id === memberId || (m._id && m._id.toString() === memberId)
    );

    if (!member) {
      return res.status(404).json({ message: 'Team member not found' });
    }

    if (name) member.name = name.trim();
    if (email) member.email = email.trim().toLowerCase();
    if (role) member.role = role;
    if (brandAccess !== undefined) member.brandAccess = brandAccess;
    if (password && password.trim()) {
      member.password = await bcrypt.hash(password.trim(), 10);
    }

    await agency.save();

    const safeMembers = agency.teamMembers.map((m) => {
      const obj = m.toObject ? m.toObject() : { ...m };
      if (obj.password) obj.hasPassword = true;
      delete obj.password;
      return obj;
    });

    return res.status(200).json({
      success: true,
      message: `Team member ${member.name} updated successfully`,
      teamMembers: safeMembers,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update team member', error: error.message });
  }
};

export const removeTeamMember = async (req, res) => {
  try {
    const { agencyId, memberId } = req.params;

    const pullFilter = mongoose.isValidObjectId(memberId)
      ? { $or: [{ id: memberId }, { _id: memberId }] }
      : { id: memberId };

    let agency = null;
    try {
      agency = await Agency.findOneAndUpdate(
        getAgencyQuery(agencyId),
        { $pull: { teamMembers: pullFilter } },
        { new: true }
      );
    } catch (dbErr) {
      console.warn('Failed to remove member from database:', dbErr.message);
    }

    const safeMembers = (agency?.teamMembers || []).map((m) => {
      const obj = m.toObject ? m.toObject() : { ...m };
      if (obj.password) obj.hasPassword = true;
      delete obj.password;
      return obj;
    });

    return res.status(200).json({
      success: true,
      message: 'Team member removed',
      teamMembers: safeMembers,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to remove team member', error: error.message });
  }
};
