import { z } from 'zod';
import { Favourite, PropertyListing } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const addFavouriteSchema = {
  body: z.object({
    listingId: z.string().regex(objectIdRegex, 'Invalid listing ID'),
    notes: z.string().trim().max(400).optional().default(''),
  }),
};

export const listingIdFavouriteParamSchema = {
  params: z.object({
    listingId: z.string().regex(objectIdRegex, 'Invalid listing ID'),
  }),
};

export const getMyFavourites = asyncHandler(async (req, res) => {
  const favourites = await Favourite.find({ user: req.user._id })
    .populate({
      path: 'listing',
      populate: { path: 'owner', select: 'name agency' },
    })
    .sort({ createdAt: -1 });

  const validFavourites = favourites.filter((item) => item.listing !== null);
  return ApiResponse.send(res, 200, { favourites: validFavourites }, 'Favourites retrieved');
});

export const addFavourite = asyncHandler(async (req, res) => {
  const { listingId, notes } = req.body;

  const listing = await PropertyListing.findById(listingId);
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }
  if (listing.status !== 'approved' || !listing.isActive) {
    throw new ApiError(
      400,
      'Only approved and active listings can be added to favourites',
      'LISTING_NOT_AVAILABLE'
    );
  }

  const favourite = await Favourite.findOneAndUpdate(
    { user: req.user._id, listing: listingId },
    { $set: { notes } },
    { upsert: true, new: true, runValidators: true }
  ).populate('listing');

  return ApiResponse.send(res, 201, { favourite }, 'Property added to favourites');
});

export const removeFavourite = asyncHandler(async (req, res) => {
  const { listingId } = req.params;
  await Favourite.deleteOne({ user: req.user._id, listing: listingId });
  return ApiResponse.send(res, 200, null, 'Property removed from favourites');
});
