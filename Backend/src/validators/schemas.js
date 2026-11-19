import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  organizationName: z.string().min(2, 'Organization name must be at least 2 characters').optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createBrandSchema = z.object({
  name: z.string().min(2, 'Brand name is required'),
  handle: z.string().min(2, 'Handle is required'),
  tagline: z.string().optional().or(z.literal('')),
  bio: z.string().optional().or(z.literal('')),
  avatar: z.string().optional().or(z.literal('')),
  coverImage: z.string().optional().or(z.literal('')),
  googleDriveLink: z.string().optional().or(z.literal('')),
  googleSheetLink: z.string().optional().or(z.literal('')),
  googleApiKey: z.string().optional().or(z.literal('')),
  googleServiceAccountJson: z.string().optional().or(z.literal('')),
  googleServiceAccountEmail: z.string().optional().or(z.literal('')),
  slug: z.string().optional().or(z.literal('')),
  organizationId: z.any().optional(),
});

export const createContentSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  contentType: z.enum(['reel', 'carousel', 'single', 'story']),
  caption: z.string().max(2200).optional(),
  hashtags: z.array(z.string()).optional(),
  status: z.enum(['draft', 'in-review', 'ready', 'scheduled', 'published']).optional(),
  media: z
    .array(
      z.object({
        url: z.string().url(),
        type: z.enum(['image', 'video']).default('image'),
        isCover: z.boolean().default(false),
      })
    )
    .optional(),
});

export const scheduleAssignmentSchema = z.object({
  contentItemId: z.string().min(1, 'Content item ID is required'),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Scheduled date must be YYYY-MM-DD'),
  publishTime: z.string().regex(/^\d{2}:\d{2}$/, 'Publish time must be HH:mm').optional(),
});

export const reorderFeedSchema = z.object({
  assignmentIds: z.array(z.string()).min(1, 'Array of assignment IDs required'),
});

export const validate = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.errors.map((err) => ({ path: err.path.join('.'), message: err.message })),
      });
    }
    return res.status(400).json({ message: 'Invalid request body' });
  }
};

