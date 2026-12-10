import mongoose from 'mongoose';

const listingVersionSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PropertyListing',
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    source: {
      type: String,
      enum: ['manual_edit', 'ai_enrichment', 'ai_valuation', 'moderation_update'],
      default: 'manual_edit',
    },
    changeSummary: {
      type: String,
      trim: true,
      maxlength: [300, 'Change summary cannot exceed 300 characters'],
      default: '',
    },
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    aiResults: {
      estimatedPrice: { type: Number, min: 0, default: null },
      confidenceScore: { type: Number, min: 0, max: 1, default: null },
      priceRange: {
        min: { type: Number, min: 0, default: null },
        max: { type: Number, min: 0, default: null },
      },
      summary: { type: String, default: '' },
      llmModel: { type: String, default: '' },
      embeddingModel: { type: String, default: '' },
      embeddingVector: {
        type: [Number],
        default: undefined,
      },
      generatedAt: { type: Date, default: null },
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

listingVersionSchema.index({ listing: 1, versionNumber: -1 }, { unique: true });

export const ListingVersion = mongoose.model('ListingVersion', listingVersionSchema);
