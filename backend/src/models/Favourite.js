import mongoose from 'mongoose';

const favouriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PropertyListing',
      required: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [400, 'Notes cannot exceed 400 characters'],
      default: '',
    },
    tags: [
      {
        type: String,
        trim: true,
        maxlength: 40,
      },
    ],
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

favouriteSchema.index({ user: 1, listing: 1 }, { unique: true });

export const Favourite = mongoose.model('Favourite', favouriteSchema);
