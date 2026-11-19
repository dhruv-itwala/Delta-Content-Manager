import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { Membership } from '../models/Membership.js';
import { Brand } from '../models/Brand.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/visual_content_studio');
    console.log('[Seed] Connected to MongoDB.');

    // Clear existing collections
    await User.deleteMany({});
    await Organization.deleteMany({});
    await Membership.deleteMany({});
    await Brand.deleteMany({});
    await ContentItem.deleteMany({});
    await CalendarPlan.deleteMany({});
    await CalendarAssignment.deleteMany({});

    console.log('[Seed] Cleared old collections.');

    // 1. Create Demo Admin User
    const adminUser = await User.create({
      name: 'Sarah Jenkins',
      email: 'sarah@aurastudio.com',
      password: 'password123',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    });

    // 2. Create Organization
    const organization = await Organization.create({
      name: 'Aura Studio Agency',
      slug: 'aura-studio',
      logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100&auto=format&fit=crop&q=80',
      plan: 'agency-pro',
      createdBy: adminUser._id,
    });

    // 3. Create Membership
    await Membership.create({
      organizationId: organization._id,
      userId: adminUser._id,
      role: 'owner',
      status: 'active',
    });

    // 4. Create Brands
    const brand1 = await Brand.create({
      organizationId: organization._id,
      name: 'Little Lifters',
      handle: '@littlelifters',
      tagline: 'Kids Strength, Agility & Movement Academy',
      avatar: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=150&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
      followers: '28.4K',
      postsCount: 142,
      followingCount: 389,
      bio: 'Building unstoppable confidence through fun movement! 🏋️‍♂️ ages 4-14. Free trial classes this week 👇',
      themeColor: '#6366f1',
    });

    const brand2 = await Brand.create({
      organizationId: organization._id,
      name: 'Lumina Skincare',
      handle: '@luminaskin',
      tagline: 'Clean Dermatological Botanical Care',
      avatar: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=150&auto=format&fit=crop&q=80',
      followers: '64.1K',
      postsCount: 295,
      followingCount: 182,
      bio: 'Science-backed clean skincare with clinically tested botanical actives. 🌿 Cruelty-free.',
      themeColor: '#ec4899',
    });

    // 5. Create Calendar Plans
    const plan1 = await CalendarPlan.create({
      organizationId: organization._id,
      brandId: brand1._id,
      title: 'January 2027 Growth & New Year Launch',
      month: 0,
      year: 2027,
      status: 'active',
    });

    const plan2 = await CalendarPlan.create({
      organizationId: organization._id,
      brandId: brand2._id,
      title: 'January 2027 Hydration Reset',
      month: 0,
      year: 2027,
      status: 'active',
    });

    // 6. Create Content Items for Brand 1
    const itemsData = [
      {
        title: 'January Wellness Reel: 5 Morning Stretches for Kids',
        contentType: 'reel',
        status: 'ready',
        caption: 'Start your kids wellness journey with these 5 energetic morning stretches! 🌟🤸',
        hashtags: ['littlelifters', 'kidsfitness', 'morningstretch'],
        media: [{ url: 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?w=800&auto=format&fit=crop&q=80', type: 'image', isCover: true }],
      },
      {
        title: 'Why Kids Need Strength Training (Carousel)',
        contentType: 'carousel',
        status: 'scheduled',
        caption: 'Debunking the biggest myth in youth sports: "Does lifting weights stunt kids growth?" ❌',
        hashtags: ['youthsports', 'strengthandconditioning'],
        media: [{ url: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800&auto=format&fit=crop&q=80', type: 'image', isCover: true }],
      },
      {
        title: 'Coach Spotlight: Meet Coach Sarah',
        contentType: 'single',
        status: 'ready',
        caption: '“Every child is an athlete in the making.” Meet Coach Sarah! 🏅',
        hashtags: ['meettheteam', 'coachspotlight'],
        media: [{ url: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=800&auto=format&fit=crop&q=80', type: 'image', isCover: true }],
      },
    ];

    const dates = ['2027-01-02', '2027-01-05', '2027-01-08'];

    for (let i = 0; i < itemsData.length; i++) {
      const item = await ContentItem.create({
        organizationId: organization._id,
        brandId: brand1._id,
        createdBy: adminUser._id,
        ...itemsData[i],
      });

      await CalendarAssignment.create({
        organizationId: organization._id,
        brandId: brand1._id,
        calendarPlanId: plan1._id,
        contentItemId: item._id,
        scheduledDate: dates[i],
        publishTime: '12:00',
        sequencePosition: i + 1,
        status: 'scheduled',
      });
    }

    console.log('[Seed] Database seeded successfully with multi-brand data!');
    console.log('Admin login credentials:');
    console.log('Email: sarah@aurastudio.com | Password: password123');
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]', error);
    process.exit(1);
  }
};

seedDatabase();

