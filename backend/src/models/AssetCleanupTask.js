import mongoose from 'mongoose';

const assetCleanupTaskSchema = new mongoose.Schema({
  listingId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  publicIds: { type: [String], required: true },
  reason: { type: String, required: true, maxlength: 80 },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  lastErrorCode: { type: String, default: '' },
}, { timestamps: true });

assetCleanupTaskSchema.index({ status: 1, createdAt: 1 });

export const AssetCleanupTask = mongoose.model('AssetCleanupTask', assetCleanupTaskSchema);
