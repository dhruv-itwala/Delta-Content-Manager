import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { Membership } from '../models/Membership.js';
import { Brand } from '../models/Brand.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ActivityLog } from '../models/ActivityLog.js';

dotenv.config();

const clearDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/visual_content_studio');
    console.log('[Clear] Connected to MongoDB.');

    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Membership.deleteMany({}),
      Brand.deleteMany({}),
      ContentItem.deleteMany({}),
      CalendarPlan.deleteMany({}),
      CalendarAssignment.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);

    console.log('[Clear] Successfully cleared all collections! Database is completely empty.');
    process.exit(0);
  } catch (error) {
    console.error('[Clear Error]', error);
    process.exit(1);
  }
};

clearDatabase();

