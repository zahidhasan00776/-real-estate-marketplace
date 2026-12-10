import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { registerSchema } from '../src/validators/authValidators.js';
import { browseListingsQuerySchema, createListingSchema, myListingsQuerySchema, updateListingSchema } from '../src/validators/listingValidators.js';
import { updateUserRoleSchema } from '../src/validators/userValidators.js';
import { moderateListingSchema } from '../src/controllers/adminController.js';
import { authorizeRoles } from '../src/middlewares/authMiddleware.js';
import { imageSignatureMatches } from '../src/middlewares/uploadMiddleware.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';

describe('Request validation and security controls', () => {
  it('rejects public administrator registration', () => {
    const result = registerSchema.body.safeParse({ name: 'Root Admin', email: 'root@example.com', password: 'StrongPass123', role: 'admin' });
    assert.equal(result.success, false);
  });

  it('rejects script and non-HTTPS listing image URLs', () => {
    const result = updateListingSchema.body.safeParse({ images: [{ url: 'javascript:alert(1)' }] });
    assert.equal(result.success, false);
    const httpResult = updateListingSchema.body.safeParse({ images: [{ url: 'http://example.com/image.png' }] });
    assert.equal(httpResult.success, false);
  });

  it('accepts HTTPS media URLs and rejects unknown update fields', () => {
    assert.equal(updateListingSchema.body.safeParse({ images: [{ url: 'https://cdn.example.com/image.png' }] }).success, true);
    assert.equal(updateListingSchema.body.safeParse({ isAdmin: true }).success, false);
  });

  it('keeps listing price inputs in the marketplace currency', () => {
    assert.equal(updateListingSchema.body.safeParse({ price: { amount: 40000, currency: 'BDT' } }).success, true);
    assert.equal(updateListingSchema.body.safeParse({ price: { amount: 40000, currency: 'USD' } }).success, false);
  });

  it('validates public listing filters and blocks malformed Mongo query values', () => {
    assert.equal(browseListingsQuerySchema.query.safeParse({ maxPrice: '40000', bedrooms: '3' }).success, true);
    assert.equal(browseListingsQuerySchema.query.safeParse({ maxPrice: 'not-a-price' }).success, false);
    assert.equal(browseListingsQuerySchema.query.safeParse({ minPrice: '50000', maxPrice: '40000' }).success, false);
    assert.equal(browseListingsQuerySchema.query.safeParse({ 'maxPrice[$gt]': '0' }).success, false);
    assert.equal(myListingsQuerySchema.query.safeParse({ status: { $ne: 'rejected' } }).success, false);
  });

  it('rejects invalid roles and requires reasons for listing moderation', () => {
    assert.equal(updateUserRoleSchema.body.safeParse({ role: 'superuser' }).success, false);
    assert.equal(moderateListingSchema.body.safeParse({ action: 'rejected', reason: '' }).success, false);
    assert.equal(moderateListingSchema.body.safeParse({ action: 'removed', reason: 'Policy violation' }).success, true);
  });

  it('checks image signatures in addition to declared MIME type', () => {
    assert.equal(imageSignatureMatches('image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0x00])), true);
    assert.equal(imageSignatureMatches('image/jpeg', Buffer.from('not an image')), false);
    assert.equal(imageSignatureMatches('image/png', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), true);
    assert.equal(imageSignatureMatches('image/webp', Buffer.from('RIFF0000WEBP')), true);
  });

  it('enforces role checks and does not echo unexpected internal errors', () => {
    let denied;
    authorizeRoles('admin')({ user: { role: 'buyer' } }, {}, (error) => { denied = error; });
    assert.equal(denied.statusCode, 403);

    const previousLog = console.error;
    let body;
    let status;
    console.error = () => {};
    try {
      errorHandler(new Error('private service token'), { method: 'GET', path: '/internal' }, {
        status(code) { status = code; return this; },
        json(payload) { body = payload; return this; },
      }, () => {});
    } finally {
      console.error = previousLog;
    }
    assert.equal(status, 500);
    assert.equal(JSON.stringify(body).includes('private service token'), false);
  });
});
