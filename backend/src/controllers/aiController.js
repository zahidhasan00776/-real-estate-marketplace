import { aiRequest } from '../services/aiClient.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { PropertyListing, LISTING_STATUSES } from '../models/index.js';
import { z } from 'zod';

const semanticFilterSchema = z.object({
  listing_type: z.enum(['sale', 'rent']).nullable().optional(),
  max_price: z.number().finite().nonnegative().nullable().optional(),
  property_type: z.string().trim().max(64).nullable().optional(),
  bedrooms: z.number().int().min(0).max(30).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  features: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
}).strict();

export const parseNaturalSearch = asyncHandler(async (req, res) => {
  if (typeof req.body.query !== 'string' || req.body.query.trim().length < 3) {
    throw new ApiError(400, 'Enter a search of at least 3 characters', 'INVALID_SEARCH_QUERY');
  }
  try {
    const result = await aiRequest('search', { query: req.body.query.trim() });
    return ApiResponse.send(res, 200, result, 'Search criteria extracted');
  } catch {
    return ApiResponse.send(res, 503, { fallback: true }, 'AI search is unavailable; use standard filters');
  }
});

export const draftListingDescription = asyncHandler(async (req, res) => {
  try {
    const result = await aiRequest('description', { details: req.body.details });
    return ApiResponse.send(res, 200, result, 'Description draft generated');
  } catch {
    throw new ApiError(503, 'Description generation is temporarily unavailable', 'AI_UNAVAILABLE');
  }
});

export const explainListingMatch = asyncHandler(async (req, res) => {
  const { criteria, listingId } = req.body;
  if (!criteria || typeof listingId !== 'string') {
    throw new ApiError(400, 'Criteria and a listing ID are required', 'INVALID_MATCH_REQUEST');
  }
  const listing = await PropertyListing.findOne({
    _id: listingId,
    status: LISTING_STATUSES.APPROVED,
    isActive: true,
  }).lean();
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }
  try {
    const property = {
      title: listing.title,
      description: listing.description,
      listingType: listing.listingType,
      propertyType: listing.propertyCategorySlug,
      price: listing.price,
      details: listing.details,
      amenities: listing.amenities,
      location: listing.location,
    };
    const result = await aiRequest('explain', { criteria, property });
    return ApiResponse.send(res, 200, result, 'Match explanation generated');
  } catch {
    throw new ApiError(503, 'Match explanation is temporarily unavailable', 'AI_UNAVAILABLE');
  }
});

export const semanticSearch = asyncHandler(async (req, res) => {
  const query = typeof req.body.query === 'string' ? req.body.query.trim() : '';
  if (query.length < 2) throw new ApiError(400, 'Enter a search phrase', 'INVALID_SEARCH_QUERY');
  const parsedFilters = semanticFilterSchema.safeParse(req.body.filters || {});
  if (!parsedFilters.success) throw new ApiError(400, 'Search criteria are invalid', 'INVALID_SEARCH_FILTERS');
  const filters = parsedFilters.data;
  const dbFilter = { status: LISTING_STATUSES.APPROVED, isActive: true };
  if (filters.listing_type) dbFilter.listingType = String(filters.listing_type).toLowerCase();
  if (filters.property_type) dbFilter.propertyCategorySlug = String(filters.property_type).toLowerCase();
  if (filters.max_price !== undefined && filters.max_price !== null) dbFilter['price.amount'] = { $lte: Number(filters.max_price) };
  if (filters.bedrooms !== undefined && filters.bedrooms !== null) dbFilter['details.bedrooms'] = { $gte: Number(filters.bedrooms) };
  if (filters.location) {
    const safe = String(filters.location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    dbFilter.$or = [{ 'location.city': new RegExp(safe, 'i') }, { 'location.area': new RegExp(safe, 'i') }, { 'location.address': new RegExp(safe, 'i') }];
  }
  const listings = await PropertyListing.find(dbFilter).sort({ createdAt: -1 }).limit(200).lean();
  try {
    const result = await aiRequest('ml/semantic-search', { query, filters, listings });
    return ApiResponse.send(res, 200, { ...result, fallback: false }, 'Semantic property search complete');
  } catch {
    return ApiResponse.send(res, 200, {
      results: listings.map((listing) => ({ listing, match_score: null, explanation: 'Conventional filters matched; semantic ranking is temporarily unavailable.' })),
      fallback: true, ranking_version: 'conventional-fallback',
    }, 'Conventional search fallback');
  }
});

export const estimateListingPrice = asyncHandler(async (req, res) => {
  const listingId = req.body.listingId;
  if (typeof listingId !== 'string') throw new ApiError(400, 'A listing ID is required', 'INVALID_ESTIMATE_REQUEST');
  const listing = await PropertyListing.findOne({ _id: listingId, status: LISTING_STATUSES.APPROVED, isActive: true }).lean();
  if (!listing) throw new ApiError(404, 'Approved property listing not found', 'LISTING_NOT_FOUND');
  return estimatePropertyData(listing, res);
});

const estimatePropertyData = async (property, res) => {
  const listings = await PropertyListing.find({ status: LISTING_STATUSES.APPROVED, isActive: true })
    .sort({ createdAt: -1 }).limit(500).lean();
  try {
    const estimate = await aiRequest('ml/price-estimate', {
      property,
      training_data: listings.length >= 30 ? listings : undefined,
    });
    return ApiResponse.send(res, 200, estimate, 'Indicative price estimate generated');
  } catch {
    throw new ApiError(503, 'Price estimate unavailable; add more property data or try again later', 'ML_UNAVAILABLE');
  }
};

export const estimateDraftPrice = asyncHandler(async (req, res) => {
  if (!req.body.property || typeof req.body.property !== 'object' || Array.isArray(req.body.property)) {
    throw new ApiError(400, 'Property details are required', 'INVALID_ESTIMATE_REQUEST');
  }
  return estimatePropertyData(req.body.property, res);
});
