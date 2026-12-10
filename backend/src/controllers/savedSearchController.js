import { z } from 'zod';
import { SavedSearch } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createSavedSearchSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name is required').max(100),
    queryText: z.string().trim().max(500).optional().default(''),
    filters: z
      .object({
        listingType: z.enum(['sale', 'rent', 'all']).optional().default('all'),
        propertyCategorySlug: z.string().trim().optional().default(''),
        minPrice: z.number().min(0).optional(),
        maxPrice: z.number().min(0).optional(),
        minBedrooms: z.number().int().min(0).optional(),
        minBathrooms: z.number().min(0).optional(),
        minArea: z.number().min(0).optional(),
        maxArea: z.number().min(0).optional(),
        city: z.string().trim().optional().default(''),
      })
      .optional()
      .default({}),
    alertFrequency: z.enum(['instant', 'daily', 'weekly', 'none']).optional().default('daily'),
  }),
};

export const savedSearchIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid saved search ID'),
  }),
};

export const getMySavedSearches = asyncHandler(async (req, res) => {
  const savedSearches = await SavedSearch.find({ user: req.user._id }).sort({ createdAt: -1 });
  return ApiResponse.send(res, 200, { savedSearches }, 'Saved searches retrieved');
});

export const createSavedSearch = asyncHandler(async (req, res) => {
  const savedSearch = await SavedSearch.create({
    user: req.user._id,
    ...req.body,
  });
  return ApiResponse.send(res, 201, { savedSearch }, 'Search saved successfully');
});

export const deleteSavedSearch = asyncHandler(async (req, res) => {
  const result = await SavedSearch.deleteOne({ _id: req.params.id, user: req.user._id });
  if (result.deletedCount === 0) {
    throw new ApiError(404, 'Saved search not found', 'SAVED_SEARCH_NOT_FOUND');
  }
  return ApiResponse.send(res, 200, null, 'Saved search deleted');
});
