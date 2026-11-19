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
  contentType: z.string().optional().default('single'),
  caption: z.string().max(2200).optional().or(z.literal('')),
  hashtags: z.array(z.string()).optional(),
  status: z.string().optional().default('unassigned'),
  organizationId: z.any().optional(),
  brandId: z.any().optional(),
  calendarPlanId: z.any().optional(),
  month: z.any().optional(),
  year: z.any().optional(),
  suggestedDate: z.string().optional().or(z.literal('')),
  media: z
    .array(
      z.object({
        url: z.string().optional().or(z.literal('')),
        type: z.string().optional().default('image'),
        isCover: z.boolean().default(false),
      }).passthrough()
    )
    .optional(),
}).passthrough();

export const scheduleAssignmentSchema = z.object({
  contentItemId: z.any(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Scheduled date must be YYYY-MM-DD'),
  publishTime: z.string().optional(),
  organizationId: z.any().optional(),
  brandId: z.any().optional(),
  calendarPlanId: z.any().optional(),
  sequencePosition: z.number().optional(),
}).passthrough();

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

