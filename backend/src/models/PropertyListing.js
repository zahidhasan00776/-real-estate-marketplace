import mongoose from 'mongoose';

export const LISTING_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  RENTED: 'rented',
  SOLD: 'sold',
  EXPIRED: 'expired',
});

const propertyListingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Listing title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Property description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Listing owner is required'],
      index: true,
    },
    listingType: {
      type: String,
      enum: ['sale', 'rent'],
      required: true,
      index: true,
    },
    propertyType: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PropertyTaxonomy',
      default: null,
    },
    propertyCategorySlug: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'apartment',
      index: true,
    },
    price: {
      amount: {
        type: Number,
        required: [true, 'Price amount in BDT is required'],
        min: [0, 'Price must be non-negative'],
      },
      currency: {
        type: String,
        default: 'BDT',
        uppercase: true,
        maxlength: 5,
      },
      negotiable: {
        type: Boolean,
        default: false,
      },
    },
    details: {
      bedrooms: { type: Number, min: 0, default: 0 },
      bathrooms: { type: Number, min: 0, default: 0 },
      areaSqFt: { type: Number, min: 0, default: 0 },
      floorNumber: { type: Number, min: -5, max: 200, default: null },
      yearBuilt: { type: Number, min: 1800, max: 2100 },
      furnished: {
        type: String,
        enum: ['unfurnished', 'semi-furnished', 'furnished'],
        default: 'unfurnished',
      },
      parkingAvailable: { type: Boolean, default: false },
      parkingSpaces: { type: Number, min: 0, default: 0 },
    },
    amenities: [
      {
        type: String,
        trim: true,
      },
    ],
    location: {
      address: { type: String, required: true, trim: true },
      area: { type: String, trim: true, default: '' },
      city: { type: String, required: true, trim: true, index: true },
      state: { type: String, trim: true, default: '' },
      country: { type: String, required: true, trim: true, default: 'Bangladesh' },
      postalCode: { type: String, trim: true, default: '' },
      geo: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number], // [longitude, latitude]
          required: true,
          validate: {
            validator(coords) {
              return (
                Array.isArray(coords) &&
                coords.length === 2 &&
                coords[0] >= -180 &&
                coords[0] <= 180 &&
                coords[1] >= -90 &&
                coords[1] <= 90
              );
            },
            message: 'Geo coordinates must be [longitude, latitude]',
          },
        },
      },
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
        caption: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    status: {
      type: String,
      enum: Object.values(LISTING_STATUSES),
      default: LISTING_STATUSES.PENDING,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    moderationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'flagged'],
      default: 'pending',
      index: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    currentVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    viewsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    aiReviewFlags: {
      type: [{
        type: { type: String, enum: ['possible_duplicate', 'price_outlier'] },
        score: Number,
        relatedListingId: String,
        modelVersion: String,
        dataSource: String,
        reason: String,
        createdAt: { type: Date, default: Date.now },
      }],
      default: [],
    },
    aiModelVersion: { type: String, default: '' },
    aiRankingVersion: { type: String, default: '' },
    aiDataSource: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.aiReviewFlags;
        delete ret.aiModelVersion;
        delete ret.aiRankingVersion;
        delete ret.aiDataSource;
        return ret;
      },
    },
  }
);

propertyListingSchema.index({ 'location.geo': '2dsphere' });
propertyListingSchema.index({
  title: 'text',
  description: 'text',
  'location.city': 'text',
  'location.area': 'text',
  'location.address': 'text',
});
propertyListingSchema.index({ status: 1, isActive: 1, listingType: 1, 'price.amount': 1 });

export const PropertyListing = mongoose.model('PropertyListing', propertyListingSchema);
