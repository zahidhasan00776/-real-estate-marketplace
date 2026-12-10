import mongoose from 'mongoose';

const propertyTaxonomySchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['property_type', 'amenity', 'neighborhood_tag', 'feature'],
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Taxonomy name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Taxonomy slug is required'],
      lowercase: true,
      trim: true,
      maxlength: [100, 'Slug cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
      default: '',
    },
    icon: {
      type: String,
      trim: true,
      default: '',
    },
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PropertyTaxonomy',
      default: null,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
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

propertyTaxonomySchema.index({ kind: 1, slug: 1 }, { unique: true });

export const PropertyTaxonomy = mongoose.model('PropertyTaxonomy', propertyTaxonomySchema);
