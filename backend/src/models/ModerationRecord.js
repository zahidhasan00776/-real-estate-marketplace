import mongoose from 'mongoose';

const moderationRecordSchema = new mongoose.Schema(
  {
    targetType: {
      type: String,
      enum: ['listing', 'user', 'inquiry', 'taxonomy'],
      required: true,
      index: true,
    },
    targetModel: {
      type: String,
      enum: ['PropertyListing', 'User', 'Inquiry', 'PropertyTaxonomy'],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'targetModel',
      index: true,
    },
    moderator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['approved', 'rejected', 'flagged', 'suspended', 'restored', 'removed', 'role_changed', 'note_added'],
      required: true,
    },
    reason: {
      type: String,
      required: [true, 'Moderation reason is required'],
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes cannot exceed 2000 characters'],
      default: '',
    },
    previousStatus: {
      type: String,
      default: '',
    },
    newStatus: {
      type: String,
      default: '',
    },
    aiFlags: [
      {
        type: String,
        trim: true,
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

moderationRecordSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export const ModerationRecord = mongoose.model('ModerationRecord', moderationRecordSchema);
