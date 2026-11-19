import { Agency } from '../models/Agency.js';
import { Admin } from '../models/Admin.js';
import { Brand } from '../models/Brand.js';
import { encryptString, decryptString, isEncrypted } from '../services/encryptionService.js';

// In-memory fallback if MongoDB connection is unavailable
const memoryAgencies = [
  {
    _id: 'agency_demo_1',
    agencyId: 'AGC-DEMO',
    name: 'Delta Global Agency',
    ownerName: 'Alex Rivera',
    ownerEmail: 'alex@deltaglobal.agency',
    // Encrypted via delta-encrypt-decrypt
    password: encryptString('agency_pass_2026'),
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
    createdAt: new Date().toISOString(),
  },
];

function generateAgencyId() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AGC-${num}`;
}

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let pass = '';
  for (let i = 0; i < 8; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass;
}

export const ensureSuperAdmin = async () => {
  try {
    const existing = await Admin.findOne({
      $or: [{ username: 'itwala_dhruv' }, { email: 'dhruvpitwala@gmail.com' }],
    });
    if (!existing) {
      await Admin.create({
        username: 'itwala_dhruv',
        email: 'dhruvpitwala@gmail.com',
        password: '#980y988cu', // Encrypted by Admin model pre-save hook
        role: 'superadmin',
      });
      console.log('[SuperAdmin] Successfully provisioned superadmin: itwala_dhruv (dhruvpitwala@gmail.com)');
    }
  } catch (err) {
    console.warn('[SuperAdmin Notice] Operating with memory fallback:', err.message);
  }
};

export const adminLogin = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username/Email and Password are required' });
    }

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    let admin = null;
    try {
      admin = await Admin.findOne({
        $or: [{ username: cleanUser }, { email: cleanUser }],
      });
    } catch {
      // Fallback
    }

    let isAuthenticated = false;

    if (admin) {
      isAuthenticated = admin.comparePassword(cleanPass);
    }

    // Direct fallback verification for itwala_dhruv
    if (!isAuthenticated) {
      const isDhruv =
        (cleanUser === 'itwala_dhruv' || cleanUser === 'dhruvpitwala@gmail.com') &&
        cleanPass === '#980y988cu';
      if (isDhruv) {
        isAuthenticated = true;
        admin = {
          username: 'itwala_dhruv',
          email: 'dhruvpitwala@gmail.com',
          role: 'superadmin',
        };
      }
    }

    if (!isAuthenticated) {
      return res.status(401).json({ message: 'Invalid Super Admin credentials' });
    }

    return res.status(200).json({
      success: true,
      message: 'Super Admin authenticated successfully',
      admin: {
        username: admin.username,
        email: admin.email,
        role: admin.role || 'superadmin',
      },
      token: encryptString(`admin_token_${admin.username}_${Date.now()}`),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Admin login error', error: error.message });
  }
};

export const getAgencies = async (req, res) => {
  try {
    let agencies = [];
    try {
      agencies = await Agency.find().sort({ createdAt: -1 }).lean();
    } catch {
      agencies = memoryAgencies;
    }

    if (!agencies || agencies.length === 0) {
      agencies = memoryAgencies;
    }

    // Decrypt passwords for authenticated Super Admin display
    const formattedAgencies = agencies.map((a) => {
      let readablePass = a.password;
      if (isEncrypted(a.password)) {
        readablePass = decryptString(a.password);
      }
      return {
        ...a,
        plainPassword: readablePass,
        isEncryptedInDB: isEncrypted(a.password),
      };
    });

    return res.status(200).json({
      success: true,
      count: formattedAgencies.length,
      agencies: formattedAgencies,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve agencies', error: error.message });
  }
};

export const createAgency = async (req, res) => {
  try {
    const { name, ownerName, ownerEmail, customPassword, tier, brandsLimit, notes } = req.body;

    if (!name || !ownerName || !ownerEmail) {
      return res.status(400).json({ message: 'Agency Name, Owner Name, and Owner Email are required' });
    }

    const agencyId = generateAgencyId();
    const rawPlainPassword = customPassword?.trim() ? customPassword.trim() : generatePassword();

    // Encrypt password using delta-encrypt-decrypt AES-256-CBC
    const encryptedPassword = encryptString(rawPlainPassword);
    const secretToken = encryptString(`sec_tok_${agencyId}_${Date.now()}`);

    const agencyData = {
      agencyId,
      name,
      ownerName,
      ownerEmail,
      password: encryptedPassword,
      secretToken,
      status: 'active',
      tier: tier || 'Agency Pro',
      brandsLimit: Number(brandsLimit) || 20,
      notes: notes || '',
      teamMembers: [
        {
          id: `tm_${Date.now()}`,
          name: ownerName,
          email: ownerEmail,
          role: 'Agency Admin',
          status: 'active',
          addedAt: new Date(),
        },
      ],
      createdAt: new Date(),
    };

    let createdAgency;
    try {
      createdAgency = await Agency.create(agencyData);
    } catch {
      createdAgency = {
        _id: `agency_${Date.now()}`,
        ...agencyData,
      };
      memoryAgencies.unshift(createdAgency);
    }

    return res.status(201).json({
      success: true,
      message: `Agency ${name} created successfully!`,
      agency: {
        _id: createdAgency._id,
        agencyId,
        name,
        ownerName,
        ownerEmail,
        tier: createdAgency.tier,
        brandsLimit: createdAgency.brandsLimit,
        isEncryptedInDB: true,
      },
      credentials: {
        agencyId,
        password: rawPlainPassword, // Plain password returned once upon creation for admin copy-paste
        ownerEmail,
        ownerName,
        isEncryptedInDB: true,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create agency', error: error.message });
  }
};

export const updateAgencyStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, tier, brandsLimit, resetPassword } = req.body;

    let updatedAgency = null;
    const updates = {};
    if (status) updates.status = status;
    if (tier) updates.tier = tier;
    if (brandsLimit) updates.brandsLimit = Number(brandsLimit);

    let newlyGeneratedPassword = null;
    if (resetPassword) {
      newlyGeneratedPassword = generatePassword();
      updates.password = encryptString(newlyGeneratedPassword);
    }

    try {
      updatedAgency = await Agency.findByIdAndUpdate(id, updates, { new: true });
    } catch {
      const idx = memoryAgencies.findIndex((a) => a._id === id || a.agencyId === id);
      if (idx !== -1) {
        memoryAgencies[idx] = { ...memoryAgencies[idx], ...updates };
        updatedAgency = memoryAgencies[idx];
      }
    }

    if (!updatedAgency) {
      return res.status(404).json({ message: 'Agency not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Agency updated successfully',
      agency: updatedAgency,
      ...(newlyGeneratedPassword && { newPassword: newlyGeneratedPassword }),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update agency', error: error.message });
  }
};

export const deleteAgency = async (req, res) => {
  try {
    const { id } = req.params;
    try {
      await Agency.findByIdAndDelete(id);
    } catch {
      const idx = memoryAgencies.findIndex((a) => a._id === id || a.agencyId === id);
      if (idx !== -1) {
        memoryAgencies.splice(idx, 1);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Agency removed successfully',
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete agency', error: error.message });
  }
};
