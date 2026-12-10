import { z } from 'zod';
import { Inquiry, PropertyListing } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createInquirySchema = {
  body: z.object({
    listingId: z.string().regex(objectIdRegex, 'Invalid listing ID'),
    subject: z.string().trim().min(2).max(160).optional().default('Property Inquiry'),
    message: z.string().trim().min(5, 'Message must be at least 5 characters').max(2000),
    preferredVisitDate: z.string().optional(),
  }),
};

export const inquiryReplySchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid inquiry ID'),
  }),
  body: z.object({
    message: z.string().trim().min(1, 'Reply message cannot be empty').max(2000),
  }),
};

export const inquiryStatusSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid inquiry ID'),
  }),
  body: z.object({
    status: z.enum(['open', 'replied', 'closed', 'archived']),
  }),
};

export const createInquiry = asyncHandler(async (req, res) => {
  const { listingId, subject, message, preferredVisitDate } = req.body;

  const listing = await PropertyListing.findById(listingId);
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  if (listing.owner.equals(req.user._id)) {
    throw new ApiError(
      400,
      'You cannot send an inquiry to your own property listing',
      'SELF_INQUIRY_BLOCKED'
    );
  }

  const inquiry = await Inquiry.create({
    listing: listing._id,
    sender: req.user._id,
    recipient: listing.owner,
    subject,
    preferredVisitDate: preferredVisitDate ? new Date(preferredVisitDate) : null,
    messages: [
      {
        sender: req.user._id,
        body: message,
        sentAt: new Date(),
      },
    ],
    lastMessageAt: new Date(),
  });

  const populated = await Inquiry.findById(inquiry._id)
    .populate('listing', 'title price location images')
    .populate('sender', 'name email phone')
    .populate('recipient', 'name email phone agency');

  return ApiResponse.send(res, 201, { inquiry: populated }, 'Inquiry sent successfully');
});

export const getSentInquiries = asyncHandler(async (req, res) => {
  const inquiries = await Inquiry.find({ sender: req.user._id })
    .populate('listing', 'title price location images')
    .populate('recipient', 'name email phone agency')
    .populate('messages.sender', 'name role')
    .sort({ lastMessageAt: -1 });

  return ApiResponse.send(res, 200, { inquiries }, 'Sent inquiries retrieved');
});

export const getReceivedInquiries = asyncHandler(async (req, res) => {
  const inquiries = await Inquiry.find({ recipient: req.user._id })
    .populate('listing', 'title price location images')
    .populate('sender', 'name email phone')
    .populate('messages.sender', 'name role')
    .sort({ lastMessageAt: -1 });

  return ApiResponse.send(res, 200, { inquiries }, 'Received inquiries retrieved');
});

export const replyToInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) {
    throw new ApiError(404, 'Inquiry not found', 'INQUIRY_NOT_FOUND');
  }

  const isParticipant =
    inquiry.sender.equals(req.user._id) ||
    inquiry.recipient.equals(req.user._id) ||
    req.user.role === 'admin';

  if (!isParticipant) {
    throw new ApiError(403, 'You do not have permission to reply to this inquiry', 'FORBIDDEN');
  }

  inquiry.messages.push({
    sender: req.user._id,
    body: req.body.message,
    sentAt: new Date(),
  });
  inquiry.lastMessageAt = new Date();
  if (inquiry.recipient.equals(req.user._id)) {
    inquiry.status = 'replied';
  }
  await inquiry.save();

  const updated = await Inquiry.findById(inquiry._id)
    .populate('listing', 'title price location images')
    .populate('sender', 'name email phone')
    .populate('recipient', 'name email phone agency')
    .populate('messages.sender', 'name role');

  return ApiResponse.send(res, 200, { inquiry: updated }, 'Reply sent successfully');
});

export const updateInquiryStatus = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) {
    throw new ApiError(404, 'Inquiry not found', 'INQUIRY_NOT_FOUND');
  }

  if (!inquiry.recipient.equals(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the recipient or an admin can update inquiry status', 'FORBIDDEN');
  }

  inquiry.status = req.body.status;
  await inquiry.save();

  return ApiResponse.send(res, 200, { inquiry }, 'Inquiry status updated');
});
