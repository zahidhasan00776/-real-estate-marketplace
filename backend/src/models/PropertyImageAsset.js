import mongoose from 'mongoose';

const propertyImageAssetSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  listingId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  url: { type: String, required: true },
  publicId: { type: String, required: true, unique: true },
}, { timestamps: true });

export const PropertyImageAsset = mongoose.model('PropertyImageAsset', propertyImageAssetSchema);
