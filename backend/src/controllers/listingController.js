import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  LISTING_STATUSES,
  ListingVersion,
  PropertyListing,
  PropertyTaxonomy,
  PropertyImageAsset,
  USER_ROLES,
} from '../models/index.js';
import {
  deleteCloudinaryImages,
  queueCloudinaryCleanup,
  uploadPropertyImages,
} from '../services/cloudinaryService.js';
import { ApiError } from '../utils/ApiError.js';
import { aiRequest } from '../services/aiClient.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const PUBLIC_VISIBLE_FILTER = {
  status: LISTING_STATUSES.APPROVED,
  isActive: true,
};

const OWNER_ALLOWED_STATUSES = new Set([
  LISTING_STATUSES.PENDING,
  LISTING_STATUSES.RENTED,
  LISTING_STATUSES.SOLD,
  LISTING_STATUSES.EXPIRED,
]);

const buildSlug = (title) => {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'property'}-${suffix}`;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertListingOwnership = (listing, user) => {
  const isOwner = listing.owner.equals(user._id);
  const isAdmin = user.role === USER_ROLES.ADMIN;
  if (!isOwner && !isAdmin) {
    throw new ApiError(
      403,
      "You do not have permission to access or modify another owner's listing",
      'LISTING_FORBIDDEN'
    );
  }
};

export const uploadImages = asyncHandler(async (req, res) => {
  const uploaded = await uploadPropertyImages(req.files, req.user._id);
  return ApiResponse.send(
    res,
    201,
    { images: uploaded },
    `${uploaded.length} property image(s) uploaded successfully`
  );
});

export const deletePendingImageUpload = asyncHandler(async (req, res) => {
  const asset = await PropertyImageAsset.findOne({ _id: req.params.assetId, owner: req.user._id, listingId: null });
  if (!asset) throw new ApiError(404, 'Pending uploaded image not found', 'IMAGE_UPLOAD_NOT_FOUND');
  const deletion = await deleteCloudinaryImages([asset.publicId]);
  await queueCloudinaryCleanup({
    publicIds: deletion.failedPublicIds,
    reason: 'pending_upload_removed',
    requestedBy: req.user._id,
  });
  await asset.deleteOne();
  return ApiResponse.send(res, 200, null, 'Pending image upload removed');
});

export const browseListings = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const skip = (page - 1) * limit;

  // Strictly only approved and active listings appear in public search
  const filter = { ...PUBLIC_VISIBLE_FILTER };

  if (req.query.listingType && ['sale', 'rent'].includes(req.query.listingType)) {
    filter.listingType = req.query.listingType;
  }

  if (req.query.category) {
    filter.propertyCategorySlug = String(req.query.category).toLowerCase().trim();
  }

  const locationQuery = req.query.city || req.query.location;
  if (locationQuery) {
    const locRegex = new RegExp(escapeRegex(String(locationQuery).trim()), 'i');
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { 'location.city': locRegex },
        { 'location.area': locRegex },
        { 'location.address': locRegex },
      ],
    });
  }

  if (req.query.featured === 'true') {
    filter.isFeatured = true;
  }

  if (req.query.minPrice || req.query.maxPrice) {
    filter['price.amount'] = {};
    if (req.query.minPrice !== undefined && req.query.minPrice !== '') {
      filter['price.amount'].$gte = Number(req.query.minPrice);
    }
    if (req.query.maxPrice !== undefined && req.query.maxPrice !== '') {
      filter['price.amount'].$lte = Number(req.query.maxPrice);
    }
  }

  if (req.query.bedrooms !== undefined && req.query.bedrooms !== '') {
    filter['details.bedrooms'] = { $gte: Number(req.query.bedrooms) };
  }

  if (req.query.bathrooms !== undefined && req.query.bathrooms !== '') {
    filter['details.bathrooms'] = { $gte: Number(req.query.bathrooms) };
  }

  if (req.query.minArea || req.query.maxArea) {
    filter['details.areaSqFt'] = {};
    if (req.query.minArea !== undefined && req.query.minArea !== '') {
      filter['details.areaSqFt'].$gte = Number(req.query.minArea);
    }
    if (req.query.maxArea !== undefined && req.query.maxArea !== '') {
      filter['details.areaSqFt'].$lte = Number(req.query.maxArea);
    }
  }

  if (req.query.amenities) {
    const rawAmenities = Array.isArray(req.query.amenities)
      ? req.query.amenities
      : String(req.query.amenities).split(',');
    const parsedAmenities = rawAmenities.map((a) => a.trim()).filter(Boolean);
    if (parsedAmenities.length > 0) {
      filter.amenities = {
        $all: parsedAmenities.map((item) => new RegExp(`^${escapeRegex(item)}$`, 'i')),
      };
    }
  }

  if (req.query.parking === 'true') {
    filter['details.parkingAvailable'] = true;
  }

  if (req.query.features) {
    const requestedFeatures = String(req.query.features).split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
    const supportedAmenities = requestedFeatures.filter((item) =>
      ['elevator', 'security system', 'balcony', 'air conditioning', 'garden', 'pool', 'fitness center'].includes(item)
    );
    if (requestedFeatures.includes('parking')) filter['details.parkingAvailable'] = true;
    if (supportedAmenities.length) {
      filter.amenities = { $all: supportedAmenities.map((item) => new RegExp(`^${escapeRegex(item)}$`, 'i')) };
    }
  }

  if (req.query.search) {
    const regex = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { title: regex },
        { description: regex },
        { 'location.city': regex },
        { 'location.area': regex },
        { 'location.address': regex },
        { propertyCategorySlug: regex },
      ],
    });
  }

  let sort = { createdAt: -1 };
  if (req.query.sort === 'price_asc') sort = { 'price.amount': 1 };
  else if (req.query.sort === 'price_desc') sort = { 'price.amount': -1 };
  else if (req.query.sort === 'popular') sort = { viewsCount: -1, createdAt: -1 };

  const [listings, total] = await Promise.all([
    PropertyListing.find(filter)
      .populate('owner', 'name agency')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    PropertyListing.countDocuments(filter),
  ]);

  return ApiResponse.send(
    res,
    200,
    { listings },
    'Listings retrieved successfully',
    {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    }
  );
});

export const getFeaturedListings = asyncHandler(async (req, res) => {
  const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));
  let listings = await PropertyListing.find({ ...PUBLIC_VISIBLE_FILTER, isFeatured: true })
    .populate('owner', 'name agency')
    .sort({ createdAt: -1 })
    .limit(limit);

  if (listings.length === 0) {
    listings = await PropertyListing.find(PUBLIC_VISIBLE_FILTER)
      .populate('owner', 'name agency')
      .sort({ viewsCount: -1, createdAt: -1 })
      .limit(limit);
  }

  return ApiResponse.send(res, 200, { listings }, 'Featured listings retrieved');
});

export const getRecentListings = asyncHandler(async (req, res) => {
  const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));
  const listings = await PropertyListing.find(PUBLIC_VISIBLE_FILTER)
    .populate('owner', 'name agency')
    .sort({ createdAt: -1 })
    .limit(limit);

  return ApiResponse.send(res, 200, { listings }, 'Recent listings retrieved');
});

export const getPopularLocations = asyncHandler(async (_req, res) => {
  const locations = await PropertyListing.aggregate([
    { $match: PUBLIC_VISIBLE_FILTER },
    {
      $group: {
        _id: '$location.city',
        count: { $sum: 1 },
        avgPrice: { $avg: '$price.amount' },
        country: { $first: '$location.country' },
      },
    },
    { $sort: { count: -1 } },
    { $limit: 8 },
    {
      $project: {
        _id: 0,
        city: '$_id',
        country: 1,
        count: 1,
        avgPrice: { $round: ['$avgPrice', 0] },
      },
    },
  ]);

  return ApiResponse.send(res, 200, { locations }, 'Popular locations retrieved');
});

export const getCategoryStats = asyncHandler(async (_req, res) => {
  const categories = await PropertyListing.aggregate([
    { $match: PUBLIC_VISIBLE_FILTER },
    {
      $group: {
        _id: '$propertyCategorySlug',
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
    {
      $project: {
        _id: 0,
        slug: '$_id',
        count: 1,
      },
    },
  ]);

  return ApiResponse.send(res, 200, { categories }, 'Property categories retrieved');
});

export const getTaxonomies = asyncHandler(async (req, res) => {
  const allowedKinds = ['property_type', 'neighborhood_tag', 'amenity'];
  const requestedKind = typeof req.query.kind === 'string' ? req.query.kind : '';
  if (requestedKind && !allowedKinds.includes(requestedKind)) throw new ApiError(400, 'Invalid catalog category', 'VALIDATION_ERROR');
  const items = await PropertyTaxonomy.find({ isActive: true, ...(requestedKind ? { kind: requestedKind } : {}) })
    .select('kind name slug description sortOrder').sort({ kind: 1, sortOrder: 1, name: 1 }).lean();
  return ApiResponse.send(res, 200, { items }, 'Active property catalog retrieved');
});

export const getSimilarProperties = asyncHandler(async (req, res) => {
  const target = await PropertyListing.findById(req.params.id);
  if (!target) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  const limit = Math.min(6, Math.max(1, Number(req.query.limit) || 3));
  const minPrice = Math.max(0, Math.floor((target.price?.amount || 0) * 0.65));
  const maxPrice = Math.ceil((target.price?.amount || 0) * 1.35) || Number.MAX_SAFE_INTEGER;

  let similar = await PropertyListing.find({
    ...PUBLIC_VISIBLE_FILTER,
    _id: { $ne: target._id },
    listingType: target.listingType,
    $or: [
      { propertyCategorySlug: target.propertyCategorySlug },
      { 'location.city': target.location?.city },
      { 'price.amount': { $gte: minPrice, $lte: maxPrice } },
    ],
  })
    .populate('owner', 'name agency')
    .sort({ createdAt: -1 })
    .limit(limit);

  if (similar.length === 0) {
    similar = await PropertyListing.find({
      ...PUBLIC_VISIBLE_FILTER,
      _id: { $ne: target._id },
      listingType: target.listingType,
    })
      .populate('owner', 'name agency')
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  return ApiResponse.send(res, 200, { listings: similar }, 'Similar properties retrieved');
});

export const createListing = asyncHandler(async (req, res) => {
  const payload = req.body;
  const isAdmin = req.user.role === USER_ROLES.ADMIN;
  const images = payload.images || [];
  const publicIds = [...new Set(images.map((image) => image.publicId).filter(Boolean))];
  const listingId = new mongoose.Types.ObjectId();
  if (publicIds.length) {
    const ownedAssets = await PropertyImageAsset.find({ owner: req.user._id, listingId: null, publicId: { $in: publicIds } }).lean();
    if (ownedAssets.length !== publicIds.length || ownedAssets.some((asset) => !images.some((image) => image.publicId === asset.publicId && image.url === asset.url))) {
      throw new ApiError(403, 'One or more images were not uploaded by this account', 'IMAGE_OWNERSHIP_FORBIDDEN');
    }
    const reservation = await PropertyImageAsset.updateMany({ owner: req.user._id, listingId: null, publicId: { $in: publicIds } }, { $set: { listingId } });
    if (reservation.modifiedCount !== publicIds.length) {
      await PropertyImageAsset.updateMany({ owner: req.user._id, listingId, publicId: { $in: publicIds } }, { $set: { listingId: null } });
      throw new ApiError(409, 'One or more uploaded images have already been assigned', 'IMAGE_ALREADY_ASSIGNED');
    }
  }

  let listing;
  try {
    listing = await PropertyListing.create({
    _id: listingId,
    title: payload.title,
    slug: buildSlug(payload.title),
    description: payload.description,
    owner: req.user._id,
    listingType: payload.listingType,
    propertyCategorySlug: payload.propertyCategorySlug,
    price: payload.price,
    details: payload.details,
    amenities: payload.amenities,
    location: {
      address: payload.location.address,
      area: payload.location.area,
      city: payload.location.city,
      state: payload.location.state,
      country: payload.location.country,
      postalCode: payload.location.postalCode,
      geo: {
        type: 'Point',
        coordinates: payload.location.coordinates,
      },
    },
    images,
    status: isAdmin ? LISTING_STATUSES.APPROVED : LISTING_STATUSES.PENDING,
    isActive: true,
    moderationStatus: isAdmin ? 'approved' : 'pending',
    currentVersion: 1,
    });
  } catch (error) {
    await PropertyImageAsset.updateMany({ owner: req.user._id, listingId, publicId: { $in: publicIds } }, { $set: { listingId: null } });
    throw error;
  }

  // Best-effort review signals. AI output is stored for administrator review only.
  try {
    const candidates = await PropertyListing.find({ _id: { $ne: listing._id }, isActive: true })
      .sort({ createdAt: -1 }).limit(200).lean();
    const trainingData = candidates.filter((item) =>
      item.status === LISTING_STATUSES.APPROVED && item.price?.amount > 0
    );
    const assessment = await aiRequest('ml/assess-listing', {
      listing: listing.toJSON(), candidates,
      training_data: trainingData.length >= 30 ? trainingData : undefined,
    });
    listing.aiReviewFlags = (assessment?.flags || []).map((flag) => ({
      ...flag, relatedListingId: flag.related_listing_id || '',
      modelVersion: flag.model_version || '', dataSource: flag.data_source || '',
    }));
    listing.aiModelVersion = assessment?.model_version || '';
    listing.aiRankingVersion = assessment?.ranking_version || '';
    listing.aiDataSource = assessment?.price_estimate?.data_source || '';
    await listing.save();
  } catch (error) {
    // A missing local model or AI service must never block listing creation.
    console.warn('[AI review signals unavailable]', error.code || 'AI_UNAVAILABLE');
  }

  await ListingVersion.create({
    listing: listing._id,
    versionNumber: 1,
    editedBy: req.user._id,
    source: 'manual_edit',
    changeSummary: 'Initial listing creation',
    snapshot: listing.toJSON(),
  });

  return ApiResponse.send(res, 201, { listing }, 'Property listing created successfully');
});

export const getMyListings = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };
  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.listingType) {
    filter.listingType = req.query.listingType;
  }

  const listings = await PropertyListing.find(filter).sort({ createdAt: -1 });
  return ApiResponse.send(res, 200, { listings }, 'Owner listings retrieved successfully');
});

export const getListingById = asyncHandler(async (req, res) => {
  const listing = await PropertyListing.findById(req.params.id).populate(
    'owner',
    'name agency'
  );
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  const isPubliclyVisible = listing.status === LISTING_STATUSES.APPROVED && listing.isActive;

  if (!isPubliclyVisible) {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required to view this listing', 'UNAUTHORIZED');
    }
    const ownerId = listing.owner._id || listing.owner;
    if (!ownerId.equals(req.user._id) && req.user.role !== USER_ROLES.ADMIN) {
      throw new ApiError(
        403,
        "You do not have permission to view another owner's non-public listing",
        'LISTING_FORBIDDEN'
      );
    }
  } else {
    PropertyListing.updateOne({ _id: listing._id }, { $inc: { viewsCount: 1 } }).catch(() => {});
  }

  return ApiResponse.send(res, 200, { listing }, 'Property listing retrieved successfully');
});

export const updateListing = asyncHandler(async (req, res) => {
  const listing = await PropertyListing.findById(req.params.id);
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  assertListingOwnership(listing, req.user);

  const { changeSummary, ...updates } = req.body;
  const isAdmin = req.user.role === USER_ROLES.ADMIN;

  if (updates.status !== undefined && updates.status !== listing.status && !isAdmin) {
    if (!OWNER_ALLOWED_STATUSES.has(updates.status)) {
      throw new ApiError(
        403,
        'Only administrators can set a listing status to approved or rejected',
        'STATUS_CHANGE_FORBIDDEN'
      );
    }
    if (updates.status === LISTING_STATUSES.PENDING) {
      listing.moderationStatus = 'pending';
    }
    listing.status = updates.status;
  } else if (updates.status !== undefined && isAdmin) {
    listing.status = updates.status;
    if (updates.status === LISTING_STATUSES.APPROVED) listing.moderationStatus = 'approved';
    if (updates.status === LISTING_STATUSES.REJECTED) listing.moderationStatus = 'rejected';
  }

  if (updates.title !== undefined) listing.title = updates.title;
  if (updates.description !== undefined) listing.description = updates.description;
  if (updates.listingType !== undefined) listing.listingType = updates.listingType;
  if (updates.propertyCategorySlug !== undefined) {
    listing.propertyCategorySlug = updates.propertyCategorySlug;
  }
  if (updates.price !== undefined) {
    listing.price = { ...listing.price.toObject(), ...updates.price };
  }
  if (updates.details !== undefined) {
    listing.details = { ...listing.details.toObject(), ...updates.details };
  }
  if (updates.location !== undefined) {
    const loc = listing.location.toObject();
    listing.location = {
      ...loc,
      ...updates.location,
      geo: updates.location.coordinates
        ? { type: 'Point', coordinates: updates.location.coordinates }
        : loc.geo,
    };
  }
  if (updates.amenities !== undefined) listing.amenities = updates.amenities;
  let newlyReservedImageIds = [];
  if (updates.images !== undefined) {
    const currentPublicIds = new Set((listing.images || []).map((image) => image.publicId).filter(Boolean));
    const requestedPublicIds = [...new Set(updates.images.map((image) => image.publicId).filter(Boolean))];
    const newlyAddedIds = requestedPublicIds.filter((publicId) => !currentPublicIds.has(publicId));
    newlyReservedImageIds = newlyAddedIds;
    if (newlyAddedIds.length) {
      const ownedAssets = await PropertyImageAsset.find({ owner: req.user._id, listingId: null, publicId: { $in: newlyAddedIds } }).lean();
      if (ownedAssets.length !== newlyAddedIds.length || ownedAssets.some((asset) => !updates.images.some((image) => image.publicId === asset.publicId && image.url === asset.url))) {
        throw new ApiError(403, 'One or more images were not uploaded by this account', 'IMAGE_OWNERSHIP_FORBIDDEN');
      }
      const reservation = await PropertyImageAsset.updateMany({ owner: req.user._id, listingId: null, publicId: { $in: newlyAddedIds } }, { $set: { listingId: listing._id } });
      if (reservation.modifiedCount !== newlyAddedIds.length) {
        await PropertyImageAsset.updateMany({ owner: req.user._id, listingId: listing._id, publicId: { $in: newlyAddedIds } }, { $set: { listingId: null } });
        throw new ApiError(409, 'One or more uploaded images have already been assigned', 'IMAGE_ALREADY_ASSIGNED');
      }
    }
    const retainedPublicIds = new Set(updates.images.map((image) => image.publicId).filter(Boolean));
    const removedPublicIds = (listing.images || [])
      .map((image) => image.publicId)
      .filter((publicId) => publicId && !retainedPublicIds.has(publicId));
    const deletion = await deleteCloudinaryImages(removedPublicIds);
    await queueCloudinaryCleanup({
      listingId: listing._id,
      publicIds: deletion.failedPublicIds,
      reason: 'listing_image_removed',
      requestedBy: req.user._id,
    });
    listing.images = updates.images;
  }
  if (updates.isActive !== undefined) listing.isActive = updates.isActive;

  listing.currentVersion += 1;
  try {
    await listing.save();
  } catch (error) {
    if (newlyReservedImageIds.length) await PropertyImageAsset.updateMany(
      { owner: req.user._id, listingId: listing._id, publicId: { $in: newlyReservedImageIds } },
      { $set: { listingId: null } }
    );
    throw error;
  }
  if (updates.images !== undefined) {
    const retainedIds = updates.images.map((image) => image.publicId).filter(Boolean);
    await PropertyImageAsset.deleteMany({ listingId: listing._id, publicId: { $nin: retainedIds } });
  }

  await ListingVersion.create({
    listing: listing._id,
    versionNumber: listing.currentVersion,
    editedBy: req.user._id,
    source: 'manual_edit',
    changeSummary: changeSummary || 'Listing updated',
    snapshot: listing.toJSON(),
  });

  return ApiResponse.send(res, 200, { listing }, 'Property listing updated successfully');
});

export const deleteListing = asyncHandler(async (req, res) => {
  const listing = await PropertyListing.findById(req.params.id);
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  assertListingOwnership(listing, req.user);

  const publicIds = (listing.images || []).map((img) => img.publicId).filter(Boolean);
  const deletion = await deleteCloudinaryImages(publicIds);
  await queueCloudinaryCleanup({
    listingId: listing._id,
    publicIds: deletion.failedPublicIds,
    reason: 'listing_deleted',
    requestedBy: req.user._id,
  });

  await PropertyListing.deleteOne({ _id: listing._id });
  await ListingVersion.deleteMany({ listing: listing._id });
  await PropertyImageAsset.deleteMany({ listingId: listing._id });
  return ApiResponse.send(res, 200, null, 'Property listing deleted successfully');
});
