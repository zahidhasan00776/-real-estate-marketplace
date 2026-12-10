import { z } from 'zod';
import { LISTING_STATUSES } from '../models/index.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const imageItemSchema = z.object({
  url: z.string().trim().url('Image URL must be valid').refine((value) => new URL(value).protocol === 'https:', 'Image URL must use HTTPS'),
  publicId: z.string().trim().optional().default(''),
  caption: z.string().trim().max(160).optional().default(''),
  isPrimary: z.boolean().optional().default(false),
});

export const listingIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid listing ID format'),
  }),
};

export const imageAssetIdParamSchema = {
  params: z.object({ assetId: z.string().regex(objectIdRegex, 'Invalid image asset ID format') }),
};

const optionalQueryNumber = (schema) => z.preprocess((value) => value === '' ? undefined : value, schema.optional());
const optionalTextOrList = z.union([
  z.string().trim().max(500),
  z.array(z.string().trim().max(100)).max(20),
]);

export const browseListingsQuerySchema = {
  query: z.object({
    page: optionalQueryNumber(z.coerce.number().int().min(1).max(1_000_000)),
    limit: optionalQueryNumber(z.coerce.number().int().min(1).max(50)),
    listingType: z.enum(['sale', 'rent']).optional(),
    category: z.string().trim().max(64).optional(),
    city: z.string().trim().max(120).optional(),
    location: z.string().trim().max(120).optional(),
    search: z.string().trim().max(120).optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc', 'popular']).optional(),
    featured: z.enum(['true', 'false']).optional(),
    minPrice: optionalQueryNumber(z.coerce.number().finite().nonnegative()),
    maxPrice: optionalQueryNumber(z.coerce.number().finite().nonnegative()),
    bedrooms: optionalQueryNumber(z.coerce.number().int().min(0).max(30)),
    bathrooms: optionalQueryNumber(z.coerce.number().finite().min(0).max(40)),
    minArea: optionalQueryNumber(z.coerce.number().finite().nonnegative()),
    maxArea: optionalQueryNumber(z.coerce.number().finite().nonnegative()),
    amenities: optionalTextOrList.optional(),
    features: z.string().trim().max(500).optional(),
    parking: z.enum(['true', 'false']).optional(),
  }).strict().refine((query) => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice,
    { message: 'Minimum price cannot exceed maximum price', path: ['minPrice'] })
    .refine((query) => query.minArea === undefined || query.maxArea === undefined || query.minArea <= query.maxArea,
      { message: 'Minimum area cannot exceed maximum area', path: ['minArea'] }),
};

export const myListingsQuerySchema = {
  query: z.object({
    status: z.enum(Object.values(LISTING_STATUSES)).optional(),
    listingType: z.enum(['sale', 'rent']).optional(),
  }).strict(),
};

export const similarListingsQuerySchema = {
  query: z.object({ limit: optionalQueryNumber(z.coerce.number().int().min(1).max(6)) }).strict(),
};

export const createListingSchema = {
  body: z.object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(160),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
    listingType: z.enum(['sale', 'rent']),
    propertyCategorySlug: z.string().trim().toLowerCase().optional().default('apartment'),
    price: z.object({
      amount: z.number().min(0, 'Price must be non-negative'),
      currency: z.literal('BDT').optional().default('BDT'),
      negotiable: z.boolean().optional().default(false),
    }),
    details: z
      .object({
        bedrooms: z.number().int().min(0).optional().default(0),
        bathrooms: z.number().min(0).optional().default(0),
        areaSqFt: z.number().min(0).optional().default(0),
        floorNumber: z.number().int().min(-5).max(200).nullable().optional(),
        yearBuilt: z.number().int().min(1800).max(2100).optional(),
        furnished: z
          .enum(['unfurnished', 'semi-furnished', 'furnished'])
          .optional()
          .default('unfurnished'),
        parkingAvailable: z.boolean().optional().default(false),
        parkingSpaces: z.number().int().min(0).optional().default(0),
      })
      .optional()
      .default({}),
    amenities: z.array(z.string().trim()).optional().default([]),
    location: z.object({
      address: z.string().trim().min(3),
      area: z.string().trim().optional().default(''),
      city: z.string().trim().min(2),
      state: z.string().trim().optional().default(''),
      country: z.string().trim().min(2).optional().default('Bangladesh'),
      postalCode: z.string().trim().optional().default(''),
      coordinates: z
        .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
        .describe('[longitude, latitude]'),
    }),
    images: z.array(imageItemSchema).max(15).optional().default([]),
  }),
};

export const updateListingSchema = {
  ...listingIdParamSchema,
  body: z
    .object({
      title: z.string().trim().min(5).max(160).optional(),
      description: z.string().trim().min(20).max(5000).optional(),
      listingType: z.enum(['sale', 'rent']).optional(),
      propertyCategorySlug: z.string().trim().toLowerCase().optional(),
      price: z
        .object({
          amount: z.number().min(0).optional(),
          currency: z.literal('BDT').optional(),
          negotiable: z.boolean().optional(),
        })
        .optional(),
      details: z
        .object({
          bedrooms: z.number().int().min(0).optional(),
          bathrooms: z.number().min(0).optional(),
          areaSqFt: z.number().min(0).optional(),
          floorNumber: z.number().int().min(-5).max(200).nullable().optional(),
          yearBuilt: z.number().int().min(1800).max(2100).optional(),
          furnished: z.enum(['unfurnished', 'semi-furnished', 'furnished']).optional(),
          parkingAvailable: z.boolean().optional(),
          parkingSpaces: z.number().int().min(0).optional(),
        })
        .optional(),
      location: z
        .object({
          address: z.string().trim().min(3).optional(),
          area: z.string().trim().optional(),
          city: z.string().trim().min(2).optional(),
          state: z.string().trim().optional(),
          country: z.string().trim().min(2).optional(),
          postalCode: z.string().trim().optional(),
          coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
        })
        .optional(),
      amenities: z.array(z.string().trim()).optional(),
      images: z.array(imageItemSchema).max(15).optional(),
      status: z.enum(Object.values(LISTING_STATUSES)).optional(),
      isActive: z.boolean().optional(),
      changeSummary: z.string().trim().max(300).optional(),
    })
    .strict(),
};
