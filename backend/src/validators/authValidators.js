import { z } from 'zod';
import { PUBLIC_REGISTRATION_ROLES } from '../models/index.js';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(80, 'Name cannot exceed 80 characters'),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .email('Please provide a valid email address'),
      password: strongPasswordSchema,
      role: z
        .string()
        .trim()
        .toLowerCase()
        .optional()
        .default('buyer'),
      phone: z.string().trim().max(30).optional().default(''),
      agency: z
        .object({
          companyName: z.string().trim().max(120).optional().default(''),
          licenseNumber: z.string().trim().max(80).optional().default(''),
          website: z.string().trim().max(200).optional().default(''),
        })
        .optional(),
    })
    .superRefine((data, ctx) => {
      if (!PUBLIC_REGISTRATION_ROLES.includes(data.role)) {
        ctx.addIssue({
          code: 'custom',
          path: ['role'],
          message:
            data.role === 'admin'
              ? 'Administrator accounts cannot be created through public registration'
              : 'Role must be either buyer or owner',
        });
      }
    }),
};

export const loginSchema = {
  body: z.object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address'),
    password: z
      .string()
      .min(1, 'Password is required'),
  }),
};
