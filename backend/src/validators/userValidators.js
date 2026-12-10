import { z } from 'zod';
import { USER_ROLES } from '../models/index.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
      phone: z.string().trim().max(30).optional(),
      bio: z.string().trim().max(500).optional(),
      agency: z
        .object({
          companyName: z.string().trim().max(120).optional(),
          licenseNumber: z.string().trim().max(80).optional(),
          website: z.string().trim().max(200).optional(),
        })
        .optional(),
      preferences: z
        .object({
          currency: z.string().trim().toUpperCase().max(5).optional(),
          notificationsEnabled: z.boolean().optional(),
        })
        .optional(),
    })
    .strict(),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters long')
      .max(72, 'New password cannot exceed 72 characters')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'New password must contain at least one number'),
  }),
};

export const userIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid user ID format'),
  }),
};

export const updateUserStatusSchema = {
  ...userIdParamSchema,
  body: z.object({
    isActive: z.boolean(),
  }),
};

export const updateUserRoleSchema = {
  ...userIdParamSchema,
  body: z.object({
    role: z.enum(Object.values(USER_ROLES), {
      error: 'Role must be buyer, owner, or admin',
    }),
  }),
};
