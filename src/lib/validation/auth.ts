// Zod schemas for authentication, registration, password reset, and citizen profile updates.

import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const signupSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Za-z]/, 'Password must include at least one letter.')
      .regex(/\d/, 'Password must include at least one number.'),
    confirm_password: z.string(),
    city_id: z.string().uuid('Please select a city.'),
    area_id: z.string().uuid('Please select an area.'),
    accept_terms: z.boolean().refine((v) => v === true, 'You must acknowledge the privacy policy and terms.'),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Za-z]/, 'Password must include at least one letter.')
      .regex(/\d/, 'Password must include at least one number.'),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  city_id: z.string().uuid().nullable().optional(),
  area_id: z.string().uuid().nullable().optional(),
  avatar_url: z
    .string()
    .trim()
    .url('Please enter a valid image URL.')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'URL must use http or https.')
    .nullable()
    .optional(),
});
