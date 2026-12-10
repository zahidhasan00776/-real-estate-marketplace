import mongoose from 'mongoose';

const messageItemSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: [true, 'Message body is required'],
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const inquirySchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PropertyListing',
      required: [true, 'Listing reference is required'],
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender is required'],
      index: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient is required'],
      index: true,
    },
    subject: {
      type: String,
      trim: true,
      maxlength: [160, 'Subject cannot exceed 160 characters'],
      default: 'Property Inquiry',
    },
    messages: {
      type: [messageItemSchema],
      validate: {
        validator(items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: 'Inquiry must contain at least one message',
      },
    },
    status: {
      type: String,
      enum: ['open', 'replied', 'closed', 'archived'],
      default: 'open',
      index: true,
    },
    preferredVisitDate: {
      type: Date,
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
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

inquirySchema.index({ sender: 1, recipient: 1, listing: 1 });

export const Inquiry = mongoose.model('Inquiry', inquirySchema);
