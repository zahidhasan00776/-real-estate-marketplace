import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import {
  Favourite,
  Inquiry,
  ListingVersion,
  ModerationRecord,
  PropertyListing,
  SavedSearch,
  User,
  USER_ROLES,
} from '../src/models/index.js';

let server;
let baseUrl;
const runId = Date.now();
const ownerEmail = `mkt.owner.${runId}@example.com`;
const buyerEmail = `mkt.buyer.${runId}@example.com`;
const adminEmail = `mkt.admin.${runId}@example.com`;
const password = 'Password123!';

const apiFetch = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { status: response.status, body };
};

describe('End-to-End Buyer & Owner Marketplace Workflows', () => {
  let ownerToken = '';
  let buyerToken = '';
  let adminToken = '';
  let saleListingId = '';
  let rentListingId = '';
  let inquiryId = '';
  let savedSearchId = '';

  before(async () => {
    if (!env.jwt.secret || env.jwt.secret.startsWith('replace_with_')) {
      throw new Error('JWT_SECRET must be set in backend/.env');
    }
    const db = await connectDatabase();
    if (!db.connected || mongoose.connection.readyState !== 1) {
      throw new Error('Valid MONGODB_URI in backend/.env is required');
    }

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
        resolve();
      });
    });

    const ownerRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Dhaka Owner',
        email: ownerEmail,
        password,
        role: 'owner',
        agency: { companyName: 'Crescent Homes BD' },
      }),
    });
    ownerToken = ownerRes.body.data.token;

    const buyerRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Dhaka Buyer',
        email: buyerEmail,
        password,
        role: 'buyer',
      }),
    });
    buyerToken = buyerRes.body.data.token;

    await User.create({
      name: 'Workflow Admin',
      email: adminEmail,
      password,
      role: USER_ROLES.ADMIN,
      isActive: true,
      isVerified: true,
    });
    const adminLogin = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: adminEmail, password }),
    });
    adminToken = adminLogin.body.data.token;
  });

  after(async () => {
    const users = await User.find({
      email: { $in: [ownerEmail, buyerEmail, adminEmail] },
    }).select('_id');
    const userIds = users.map((u) => u._id);

    if (userIds.length > 0) {
      const listings = await PropertyListing.find({ owner: { $in: userIds } }).select('_id');
      const listingIds = listings.map((l) => l._id);

      await Promise.all([
        Favourite.deleteMany({ user: { $in: userIds } }),
        SavedSearch.deleteMany({ user: { $in: userIds } }),
        Inquiry.deleteMany({ $or: [{ sender: { $in: userIds } }, { recipient: { $in: userIds } }] }),
        ModerationRecord.deleteMany({ targetId: { $in: listingIds } }),
        ListingVersion.deleteMany({ listing: { $in: listingIds } }),
        PropertyListing.deleteMany({ _id: { $in: listingIds } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
  });

  it('owner creates sale & rent properties as pending, hidden from public search', async () => {
    const saleRes = await apiFetch('/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        title: `Luxury Gulshan Apartment ${runId}`,
        description: 'South-facing modern apartment with generator backup and dedicated parking.',
        listingType: 'sale',
        propertyCategorySlug: 'apartment',
        price: { amount: 18500000, currency: 'BDT', negotiable: true },
        details: {
          bedrooms: 3,
          bathrooms: 3,
          areaSqFt: 2150,
          floorNumber: 7,
          parkingAvailable: true,
          parkingSpaces: 1,
        },
        amenities: ['Parking', 'Elevator', 'Security System'],
        location: {
          address: 'Road 71, House 12',
          area: 'Gulshan 2',
          city: 'Dhaka',
          country: 'Bangladesh',
          coordinates: [90.4152, 23.7925],
        },
      }),
    });

    assert.equal(saleRes.status, 201);
    assert.equal(saleRes.body.data.listing.status, 'pending');
    assert.equal(saleRes.body.data.listing.price.currency, 'BDT');
    assert.equal(saleRes.body.data.listing.details.floorNumber, 7);
    assert.equal(saleRes.body.data.listing.details.parkingAvailable, true);
    saleListingId = saleRes.body.data.listing._id;

    const rentRes = await apiFetch('/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        title: `Banani Lakeview Flat ${runId}`,
        description: 'Bright 2-bedroom apartment close to offices and lakeside park.',
        listingType: 'rent',
        propertyCategorySlug: 'apartment',
        price: { amount: 45000, currency: 'BDT' },
        details: {
          bedrooms: 2,
          bathrooms: 2,
          areaSqFt: 1350,
          floorNumber: 4,
          parkingAvailable: false,
        },
        amenities: ['Elevator', 'Balcony'],
        location: {
          address: 'Road 11, Block F',
          area: 'Banani',
          city: 'Dhaka',
          country: 'Bangladesh',
          coordinates: [90.4043, 23.7937],
        },
      }),
    });
    assert.equal(rentRes.status, 201);
    rentListingId = rentRes.body.data.listing._id;

    // Public search must NOT return pending listings
    const publicSearch = await apiFetch(`/listings?search=${runId}`);
    assert.equal(publicSearch.status, 200);
    assert.equal(publicSearch.body.data.listings.length, 0);

    // Non-admin owner cannot approve their own listing
    const selfApprove = await apiFetch(`/listings/${saleListingId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'approved' }),
    });
    assert.equal(selfApprove.status, 403);
  });

  it('admin approves listings, making them visible in filtered public search', async () => {
    const approveSale = await apiFetch(`/admin/listings/${saleListingId}/moderation`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'approved', reason: 'Verified property details' }),
    });
    assert.equal(approveSale.status, 200);
    assert.equal(approveSale.body.data.listing.status, 'approved');

    const approveRent = await apiFetch(`/admin/listings/${rentListingId}/moderation`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ action: 'approved', reason: 'Verified rental listing' }),
    });
    assert.equal(approveRent.status, 200);

    // Filter by location, minArea, bedrooms, amenities, and price range
    const filtered = await apiFetch(
      `/listings?search=${runId}&city=Dhaka&listingType=sale&minPrice=10000000&maxPrice=25000000&bedrooms=3&bathrooms=3&minArea=2000&amenities=Parking,Elevator&sort=price_asc`
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.listings.length, 1);
    assert.equal(filtered.body.data.listings[0]._id, saleListingId);

    // Similar properties endpoint
    const similarRes = await apiFetch(`/listings/${saleListingId}/similar`);
    assert.equal(similarRes.status, 200);
    assert.ok(Array.isArray(similarRes.body.data.listings));
  });

  it('buyer completes favourite, saved search, and inquiry workflows with owner reply', async () => {
    const naturalSearch = await apiFetch('/ai/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({ query: 'Find a 3-bedroom apartment for sale in Dhaka under 20 million BDT with parking' }),
    });
    assert.equal(naturalSearch.status, 200);
    assert.ok(naturalSearch.body.data.criteria);

    // These are the buyer-reviewed criteria from the natural-language draft.
    const semanticResults = await apiFetch('/ai/semantic-search', {
      method: 'POST',
      body: JSON.stringify({
        query: '3-bedroom apartment for sale in Dhaka with parking',
        filters: { listing_type: 'sale', max_price: 20000000, property_type: 'apartment',
          bedrooms: 3, location: 'Dhaka', features: ['parking'] },
      }),
    });
    assert.equal(semanticResults.status, 200);
    assert.ok(semanticResults.body.data.results.some((result) => result.listing._id === saleListingId));
    assert.equal(typeof semanticResults.body.data.results[0].match_score, 'number');
    assert.ok(semanticResults.body.data.results[0].ranking_version);

    const priceEstimate = await apiFetch('/ai/price-estimate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({ listingId: saleListingId }),
    });
    assert.equal(priceEstimate.status, 200);
    assert.ok(priceEstimate.body.data.range_low < priceEstimate.body.data.range_high);
    assert.ok(priceEstimate.body.data.model_version);

    // Favourite
    const favAdd = await apiFetch('/favourites', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({ listingId: saleListingId }),
    });
    assert.equal(favAdd.status, 201);

    const favList = await apiFetch('/favourites', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(favList.status, 200);
    assert.ok(favList.body.data.favourites.some((f) => f.listing._id === saleListingId));

    // Saved search
    const saveSearch = await apiFetch('/saved-searches', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({
        name: `Gulshan 3-Bed ${runId}`,
        filters: { listingType: 'sale', city: 'Dhaka', minBedrooms: 3, minArea: 1800 },
      }),
    });
    assert.equal(saveSearch.status, 201);
    savedSearchId = saveSearch.body.data.savedSearch._id;

    // Buyer sends inquiry to owner
    const inqCreate = await apiFetch('/inquiries', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({
        listingId: saleListingId,
        subject: 'Visit Request',
        message: 'Is this apartment available for a visit this Friday?',
      }),
    });
    assert.equal(inqCreate.status, 201);
    inquiryId = inqCreate.body.data.inquiry._id;

    // Owner sees received inquiry and replies
    const received = await apiFetch('/inquiries/received', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(received.status, 200);
    assert.ok(received.body.data.inquiries.some((i) => i._id === inquiryId));

    const reply = await apiFetch(`/inquiries/${inquiryId}/reply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ message: 'Yes, Friday at 4 PM works great!' }),
    });
    assert.equal(reply.status, 200);
    assert.equal(reply.body.data.inquiry.status, 'replied');
    assert.equal(reply.body.data.inquiry.messages.length, 2);

    // Cleanup buyer items
    await apiFetch(`/favourites/${saleListingId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    await apiFetch(`/saved-searches/${savedSearchId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
  });

  it('owner marks rental property rented so it leaves public search, and deletes own listing', async () => {
    const markRented = await apiFetch(`/listings/${rentListingId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'rented', changeSummary: 'Tenant signed lease' }),
    });
    assert.equal(markRented.status, 200);
    assert.equal(markRented.body.data.listing.status, 'rented');

    const publicRentCheck = await apiFetch(`/listings?search=${runId}&listingType=rent`);
    assert.equal(publicRentCheck.status, 200);
    assert.equal(publicRentCheck.body.data.listings.length, 0);

    const deleteSale = await apiFetch(`/listings/${saleListingId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(deleteSale.status, 200);
  });
});
