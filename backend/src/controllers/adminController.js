import { z } from 'zod';
import {
  Favourite,
  Inquiry,
  LISTING_STATUSES,
  ModerationRecord,
  PropertyListing,
  PropertyTaxonomy,
  SavedSearch,
  User,
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const moderateListingSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid listing ID'),
  }),
  body: z.object({
    action: z.enum(['approved', 'rejected', 'flagged', 'restored', 'removed']),
    reason: z.string().trim().min(3, 'Moderation reason is required').max(500),
    notes: z.string().trim().max(2000).optional().default(''),
    isFeatured: z.boolean().optional(),
  }),
};

export const getSystemStats = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    usersByRoleAgg,
    totalListings,
    listingsByStatusAgg,
    listingsByModerationAgg,
    totalInquiries,
    totalFavourites,
    totalSavedSearches,
    totalModerationRecords,
    topCities,
    recentModerations,
    recentUsers,
    recentListings,
    recentInquiries,
  ] = await Promise.all([
    User.countDocuments(),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    PropertyListing.countDocuments(),
    PropertyListing.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    PropertyListing.aggregate([{ $group: { _id: '$moderationStatus', count: { $sum: 1 } } }]),
    Inquiry.countDocuments(),
    Favourite.countDocuments(),
    SavedSearch.countDocuments(),
    ModerationRecord.countDocuments(),
    PropertyListing.aggregate([
      { $group: { _id: '$location.city', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $project: { _id: 0, city: '$_id', count: 1 } },
    ]),
    ModerationRecord.find().populate('moderator', 'name').sort({ createdAt: -1 }).limit(8).lean(),
    User.find().select('name role createdAt').sort({ createdAt: -1 }).limit(5).lean(),
    PropertyListing.find().select('title status location.city createdAt').sort({ createdAt: -1 }).limit(5).lean(),
    Inquiry.find().select('subject createdAt').sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const toMap = (rows) =>
    rows.reduce((acc, row) => {
      if (row._id) acc[row._id] = row.count;
      return acc;
    }, {});

  const byStatus = toMap(listingsByStatusAgg);
  const byModeration = toMap(listingsByModerationAgg);
  const byRole = toMap(usersByRoleAgg);
  const recentActivities = [
    ...recentModerations.map((record) => ({ type: 'moderation', label: `${record.action}: ${record.reason}`, actor: record.moderator?.name || 'Administrator', createdAt: record.createdAt })),
    ...recentUsers.map((user) => ({ type: 'user', label: `${user.name} joined as ${user.role}`, actor: user.name, createdAt: user.createdAt })),
    ...recentListings.map((listing) => ({ type: 'listing', label: `${listing.title} submitted (${listing.status})`, actor: 'Property listing', createdAt: listing.createdAt })),
    ...recentInquiries.map((inquiry) => ({ type: 'inquiry', label: `New inquiry: ${inquiry.subject || 'Property inquiry'}`, actor: 'Buyer', createdAt: inquiry.createdAt })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12);

  return ApiResponse.send(
    res,
    200,
    {
      users: {
        total: totalUsers,
        byRole,
        buyersRenters: byRole.buyer || 0,
        ownersAgents: byRole.owner || 0,
      },
      listings: {
        total: totalListings,
        byStatus,
        approved: byStatus.approved || 0,
        pending: byStatus.pending || 0,
        rejected: byStatus.rejected || 0,
        flagged: byModeration.flagged || 0,
        byModeration,
      },
      engagement: {
        totalInquiries,
        totalFavourites,
        totalSavedSearches,
        totalModerationRecords,
      },
      topCities,
      recentActivities,
    },
    'System statistics retrieved'
  );
});

export const getAdminListings = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  if (!Number.isInteger(page) || page < 1 || page > 1_000_000 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, 'Invalid listing pagination values', 'VALIDATION_ERROR');
  }
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.aiReviewOnly !== undefined && !['true', 'false'].includes(req.query.aiReviewOnly)) throw new ApiError(400, 'Invalid AI review filter', 'VALIDATION_ERROR');
  if (req.query.aiReviewOnly === 'true') filter['aiReviewFlags.0'] = { $exists: true };
  if (req.query.status) {
    if (!Object.values(LISTING_STATUSES).includes(req.query.status)) throw new ApiError(400, 'Invalid listing status', 'VALIDATION_ERROR');
    filter.status = req.query.status;
  }
  if (req.query.moderationStatus) {
    if (!['pending', 'approved', 'rejected', 'flagged'].includes(req.query.moderationStatus)) throw new ApiError(400, 'Invalid moderation status', 'VALIDATION_ERROR');
    filter.moderationStatus = req.query.moderationStatus;
  }
  if (req.query.listingType) {
    if (!['sale', 'rent'].includes(req.query.listingType)) throw new ApiError(400, 'Invalid listing type', 'VALIDATION_ERROR');
    filter.listingType = req.query.listingType;
  }
  if (req.query.search) {
    if (typeof req.query.search !== 'string' || req.query.search.length > 120) throw new ApiError(400, 'Search text is invalid', 'VALIDATION_ERROR');
    const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { 'location.city': regex }];
  }

  const [listings, total] = await Promise.all([
    PropertyListing.find(filter)
      .populate('owner', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PropertyListing.countDocuments(filter),
  ]);

  return ApiResponse.send(
    res,
    200,
    { listings },
    'Admin listings retrieved',
    {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    }
  );
});

export const moderateListing = asyncHandler(async (req, res) => {
  const listing = await PropertyListing.findById(req.params.id);
  if (!listing) {
    throw new ApiError(404, 'Property listing not found', 'LISTING_NOT_FOUND');
  }

  const { action, reason, notes, isFeatured } = req.body;
  const previousStatus = `${listing.status}:${listing.moderationStatus}`;

  if (action === 'approved' || action === 'restored') {
    listing.moderationStatus = 'approved';
    listing.status = 'approved';
    listing.isActive = true;
  } else if (action === 'rejected') {
    listing.moderationStatus = 'rejected';
    listing.status = 'rejected';
  } else if (action === 'flagged') {
    listing.moderationStatus = 'flagged';
  } else if (action === 'removed') {
    listing.status = LISTING_STATUSES.REJECTED;
    listing.moderationStatus = 'rejected';
    listing.isActive = false;
  }

  if (typeof isFeatured === 'boolean') {
    listing.isFeatured = isFeatured;
  }

  await listing.save();

  const record = await ModerationRecord.create({
    targetType: 'listing',
    targetModel: 'PropertyListing',
    targetId: listing._id,
    moderator: req.user._id,
    action,
    reason,
    notes,
    previousStatus,
    newStatus: `${listing.status}:${listing.moderationStatus}`,
  });

  return ApiResponse.send(
    res,
    200,
    { listing, moderationRecord: record },
    `Listing ${action} successfully`
  );
});

export const getModerationRecords = asyncHandler(async (_req, res) => {
  const records = await ModerationRecord.find()
    .populate('moderator', 'name email')
    .sort({ createdAt: -1 })
    .limit(50);

  return ApiResponse.send(res, 200, { records }, 'Moderation records retrieved');
});

const taxonomyKinds = ['property_type', 'neighborhood_tag', 'amenity'];
export const taxonomyIdParamSchema = { params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid catalog item ID') }) };
const taxonomyBodySchema = z.object({
  kind: z.enum(taxonomyKinds),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
  isActive: z.boolean().optional(),
}).strict();

const buildTaxonomySlug = (name) => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const parseTaxonomyBody = (schema, body) => {
  const result = schema.safeParse(body);
  if (!result.success) throw new ApiError(400, result.error.issues[0]?.message || 'Invalid catalog data', 'VALIDATION_ERROR',
    result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
  return result.data;
};

const logTaxonomyChange = (item, moderator, action, reason) => ModerationRecord.create({
  targetType: 'taxonomy', targetModel: 'PropertyTaxonomy', targetId: item._id,
  moderator, action, reason, newStatus: `${item.kind}:${item.isActive ? 'active' : 'archived'}`,
});

export const listTaxonomies = asyncHandler(async (req, res) => {
  const kind = req.query.kind;
  if (kind && !taxonomyKinds.includes(kind)) throw new ApiError(400, 'Invalid catalog category', 'VALIDATION_ERROR');
  const items = await PropertyTaxonomy.find(kind ? { kind } : {}).sort({ kind: 1, sortOrder: 1, name: 1 });
  return ApiResponse.send(res, 200, { items }, 'Property catalog retrieved');
});

export const createTaxonomy = asyncHandler(async (req, res) => {
  const payload = parseTaxonomyBody(taxonomyBodySchema, req.body);
  const slug = buildTaxonomySlug(payload.name);
  if (!slug) throw new ApiError(400, 'Name must contain letters or numbers', 'INVALID_TAXONOMY_NAME');
  const item = await PropertyTaxonomy.create({ ...payload, slug, isActive: payload.isActive ?? true });
  await logTaxonomyChange(item, req.user._id, 'note_added', `Created ${item.kind}: ${item.name}`);
  return ApiResponse.send(res, 201, { item }, 'Catalog item created');
});

export const updateTaxonomy = asyncHandler(async (req, res) => {
  const payload = parseTaxonomyBody(taxonomyBodySchema.partial(), req.body);
  const updates = { ...payload };
  if (payload.name) {
    updates.slug = buildTaxonomySlug(payload.name);
    if (!updates.slug) throw new ApiError(400, 'Name must contain letters or numbers', 'INVALID_TAXONOMY_NAME');
  }
  const item = await PropertyTaxonomy.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true });
  if (!item) throw new ApiError(404, 'Catalog item not found', 'TAXONOMY_NOT_FOUND');
  await logTaxonomyChange(item, req.user._id, 'note_added', `Updated ${item.kind}: ${item.name}`);
  return ApiResponse.send(res, 200, { item }, 'Catalog item updated');
});

export const archiveTaxonomy = asyncHandler(async (req, res) => {
  const item = await PropertyTaxonomy.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!item) throw new ApiError(404, 'Catalog item not found', 'TAXONOMY_NOT_FOUND');
  await logTaxonomyChange(item, req.user._id, 'note_added', `Archived ${item.kind}: ${item.name}`);
  return ApiResponse.send(res, 200, { item }, 'Catalog item archived');
});
