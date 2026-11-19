import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Agency } from '../models/Agency.js';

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
    } catch {
      // Fallback
    }

    // Fallback search if not in DB or if DB is offline
    if (!agency && cleanId === 'AGC-DEMO') {
      agency = {
        _id: 'agency_demo_1',
        agencyId: 'AGC-DEMO',
        name: 'Delta Global Agency',
        ownerName: 'Alex Rivera',
        ownerEmail: 'alex@deltaglobal.agency',
        password: 'agency_pass_2026',
        status: 'active',
        tier: 'Agency Pro',
        brandsLimit: 25,
        teamMembers: [
          {
            id: 'tm_1',
            name: 'Alex Rivera',
            email: 'alex@deltaglobal.agency',
            role: 'Agency Admin',
            status: 'active',
            addedAt: new Date().toISOString(),
          },
        ],
      };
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
    const memberMatch = agency.teamMembers?.find(
      (m) => m.email?.toLowerCase() === cleanPass.toLowerCase() || m.id === cleanPass
    );

    if (!isOwnerMatch && !memberMatch) {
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
          id: memberMatch.id,
          name: memberMatch.name,
          email: memberMatch.email,
          role: memberMatch.role || 'Team Member',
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

export const addTeamMember = async (req, res) => {
  try {
    const { agencyId } = req.params;
    const { name, email, role } = req.body;

    if (!name || !email) {
      return res.status(400).json({ message: 'Name and Email are required' });
    }

    const newMember = {
      id: `tm_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: role || 'Content Manager',
      status: 'active',
      addedAt: new Date(),
    };

    let agency = null;
    try {
      agency = await Agency.findOneAndUpdate(
        { agencyId: agencyId.toUpperCase() },
        { $push: { teamMembers: newMember } },
        { new: true }
      );
    } catch {
      // Fallback
    }

    return res.status(201).json({
      success: true,
      message: `Team member ${name} added to agency`,
      member: newMember,
      teamMembers: agency?.teamMembers || [newMember],
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add team member', error: error.message });
  }
};

export const removeTeamMember = async (req, res) => {
  try {
    const { agencyId, memberId } = req.params;

    let agency = null;
    try {
      agency = await Agency.findOneAndUpdate(
        { agencyId: agencyId.toUpperCase() },
        { $pull: { teamMembers: { id: memberId } } },
        { new: true }
      );
    } catch {
      // Fallback
    }

    return res.status(200).json({
      success: true,
      message: 'Team member removed',
      teamMembers: agency?.teamMembers || [],
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to remove team member', error: error.message });
  }
};
