import mongoose from 'mongoose';

const savedSearchSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Saved search name is required'],
      trim: true,
      maxlength: [100, 'Saved search name cannot exceed 100 characters'],
    },
    queryText: {
      type: String,
      trim: true,
      maxlength: [500, 'Query text cannot exceed 500 characters'],
      default: '',
    },
    filters: {
      listingType: { type: String, enum: ['sale', 'rent', 'all'], default: 'all' },
      propertyCategorySlug: { type: String, trim: true, default: '' },
      minPrice: { type: Number, min: 0 },
      maxPrice: { type: Number, min: 0 },
      minBedrooms: { type: Number, min: 0 },
      minBathrooms: { type: Number, min: 0 },
      minArea: { type: Number, min: 0 },
      maxArea: { type: Number, min: 0 },
      city: { type: String, trim: true, default: '' },
      amenities: [{ type: String, trim: true }],
      bounds: {
        north: Number,
        south: Number,
        east: Number,
        west: Number,
      },
    },
    alertFrequency: {
      type: String,
      enum: ['instant', 'daily', 'weekly', 'none'],
      default: 'daily',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastMatchedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const SavedSearch = mongoose.model('SavedSearch', savedSearchSchema);
