import { z } from 'zod';
import { ContactMessage } from '../models/index.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createContactSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name is required').max(100),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(160),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
  }),
};

export const submitContactMessage = asyncHandler(async (req, res) => {
  const contactMessage = await ContactMessage.create(req.body);
  return ApiResponse.send(
    res,
    201,
    { contactMessage },
    'Thank you for reaching out. Our team has received your message.'
  );
});
