import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { ListingVersion, PropertyListing, RevokedToken, User, USER_ROLES } from '../src/models/index.js';

let server;
let baseUrl;
const testRunId = Date.now();
const buyerEmail = `buyer.${testRunId}@example.com`;
const ownerAEmail = `owner.a.${testRunId}@example.com`;
const ownerBEmail = `owner.b.${testRunId}@example.com`;
const adminEmail = `admin.${testRunId}@example.com`;
const validPassword = 'Password123!';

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

describe('Database & Authentication System Integration Tests', () => {
  before(async () => {
    if (!env.jwt.secret || env.jwt.secret.startsWith('replace_with_')) {
      throw new Error('JWT_SECRET must be set in backend/.env before running tests');
    }

    const dbStatus = await connectDatabase();
    if (!dbStatus.connected || mongoose.connection.readyState !== 1) {
      throw new Error('Valid MONGODB_URI in backend/.env is required to run MongoDB integration tests');
    }

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
        resolve();
      });
    });
  });

  after(async () => {
    const testUsers = await User.find({
      email: { $in: [buyerEmail, ownerAEmail, ownerBEmail, adminEmail] },
    }).select('_id');
    const testUserIds = testUsers.map((u) => u._id);

    if (testUserIds.length > 0) {
      const listings = await PropertyListing.find({ owner: { $in: testUserIds } }).select('_id');
      const listingIds = listings.map((l) => l._id);

      await Promise.all([
        ListingVersion.deleteMany({ listing: { $in: listingIds } }),
        PropertyListing.deleteMany({ _id: { $in: listingIds } }),
        RevokedToken.deleteMany({ user: { $in: testUserIds } }),
        User.deleteMany({ _id: { $in: testUserIds } }),
      ]);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
  });

  let buyerToken = '';
  let ownerAToken = '';
  let ownerBToken = '';
  let adminToken = '';
  let ownerAListingId = '';

  it('rejects public registration with admin role', async () => {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Attempted Admin',
        email: `blocked.admin.${testRunId}@example.com`,
        password: validPassword,
        role: 'admin',
      }),
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('registers a buyer account, hashes password in MongoDB, and issues JWT', async () => {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Buyer',
        email: buyerEmail,
        password: validPassword,
        role: 'buyer',
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, buyerEmail);
    assert.equal(res.body.data.user.role, 'buyer');
    assert.equal(res.body.data.user.password, undefined);

    const dbUser = await User.findOne({ email: buyerEmail }).select('+password');
    assert.ok(dbUser);
    assert.notEqual(dbUser.password, validPassword);
    assert.ok(dbUser.password.startsWith('$2'));

    buyerToken = res.body.data.token;
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Buyer',
        email: buyerEmail,
        password: validPassword,
        role: 'buyer',
      }),
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  it('rejects login with invalid credentials', async () => {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: buyerEmail,
        password: 'WrongPassword999!',
      }),
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
  });

  it('logs in with valid credentials and validates JWT on protected route', async () => {
    const loginRes = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: buyerEmail,
        password: validPassword,
      }),
    });

    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.data.token);
    buyerToken = loginRes.body.data.token;

    const noTokenRes = await apiFetch('/auth/me');
    assert.equal(noTokenRes.status, 401);

    const badTokenRes = await apiFetch('/auth/me', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(badTokenRes.status, 401);

    const meRes = await apiFetch('/auth/me', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, buyerEmail);
  });

  it('updates user profile in MongoDB', async () => {
    const updateRes = await apiFetch('/users/me', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({
        name: 'Updated Buyer Name',
        phone: '+1-555-0100',
        bio: 'Looking for a 2-bedroom apartment.',
      }),
    });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.user.name, 'Updated Buyer Name');
    assert.equal(updateRes.body.data.user.phone, '+1-555-0100');
  });

  it('enforces role-based authorization and listing ownership isolation', async () => {
    // Buyer cannot access admin users list or create listings
    const buyerAdminRes = await apiFetch('/users', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(buyerAdminRes.status, 403);

    const buyerCreateListingRes = await apiFetch('/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: JSON.stringify({
        title: 'Unauthorized Buyer Listing',
        description: 'This request should be rejected because user is a buyer.',
        listingType: 'sale',
        price: { amount: 250000 },
        location: {
          address: '100 Main St',
          city: 'New York',
          coordinates: [-74.006, 40.7128],
        },
      }),
    });
    assert.equal(buyerCreateListingRes.status, 403);

    // Register Owner A & Owner B
    const ownerARes = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Owner Alpha',
        email: ownerAEmail,
        password: validPassword,
        role: 'owner',
        agency: { companyName: 'Alpha Realty' },
      }),
    });
    assert.equal(ownerARes.status, 201);
    ownerAToken = ownerARes.body.data.token;

    const ownerBRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Owner Beta',
        email: ownerBEmail,
        password: validPassword,
        role: 'owner',
      }),
    });
    assert.equal(ownerBRes.status, 201);
    ownerBToken = ownerBRes.body.data.token;

    // Owner A creates a pending listing
    const createRes = await apiFetch('/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerAToken}` },
      body: JSON.stringify({
        title: 'Owner Alpha Private Loft',
        description: 'Spacious loft apartment with skyline views in downtown.',
        listingType: 'sale',
        price: { amount: 6500000 },
        location: {
          address: '200 Gulshan Ave',
          city: 'Dhaka',
          coordinates: [90.4125, 23.8103],
        },
      }),
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.listing.status, 'pending');
    ownerAListingId = createRes.body.data.listing._id;

    // Owner B cannot view, update, or delete Owner A's draft listing
    const otherGet = await apiFetch(`/listings/${ownerAListingId}`, {
      headers: { Authorization: `Bearer ${ownerBToken}` },
    });
    assert.equal(otherGet.status, 403);

    const otherPatch = await apiFetch(`/listings/${ownerAListingId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerBToken}` },
      body: JSON.stringify({ title: 'Hijacked Title' }),
    });
    assert.equal(otherPatch.status, 403);

    const otherDelete = await apiFetch(`/listings/${ownerAListingId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerBToken}` },
    });
    assert.equal(otherDelete.status, 403);

    // Seeded Admin can access /users
    await User.create({
      name: 'Test Admin',
      email: adminEmail,
      password: validPassword,
      role: USER_ROLES.ADMIN,
      isActive: true,
      isVerified: true,
    });
    const adminLoginRes = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: adminEmail, password: validPassword }),
    });
    assert.equal(adminLoginRes.status, 200);
    adminToken = adminLoginRes.body.data.token;

    const adminUsersRes = await apiFetch('/users', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminUsersRes.status, 200);
    assert.ok(Array.isArray(adminUsersRes.body.data.users));
  });

  it('revokes JWT in MongoDB on logout', async () => {
    const logoutRes = await apiFetch('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await apiFetch('/auth/me', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(afterLogoutRes.status, 401);
    assert.equal(afterLogoutRes.body.error.code, 'TOKEN_REVOKED');
  });
});
