import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { uploadListingImagesMiddleware } from '../src/middlewares/uploadMiddleware.js';

const boundary = '----marketplace-upload-test';
const imagePart = (contents, contentType = 'image/png', filename = 'sample.png') => Buffer.concat([
  Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="images"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`),
  contents,
  Buffer.from(`\r\n--${boundary}--\r\n`),
]);

const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
const app = express();
app.post('/upload', uploadListingImagesMiddleware, (req, res) => res.status(200).json({ count: req.files.length }));
app.use((error, _req, res, _next) => res.status(error.statusCode || 500).json({ code: error.code || 'UPLOAD_FAILED' }));

let server;
let baseUrl;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

const postFile = async (bytes, type = 'image/png', filename = 'sample.png') => fetch(`${baseUrl}/upload`, {
  method: 'POST',
  headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  body: imagePart(bytes, type, filename),
});

describe('Property image upload validation', () => {
  it('accepts a supported image with a matching signature', async () => {
    const response = await postFile(pngHeader);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { count: 1 });
  });

  it('rejects an unsupported MIME type and a mismatched signature', async () => {
    const wrongType = await postFile(Buffer.from('not an image'), 'text/plain', 'sample.txt');
    assert.equal(wrongType.status, 400);
    assert.equal((await wrongType.json()).code, 'INVALID_IMAGE_TYPE');

    const wrongSignature = await postFile(Buffer.from('not a png'));
    assert.equal(wrongSignature.status, 400);
    assert.equal((await wrongSignature.json()).code, 'INVALID_IMAGE_CONTENT');
  });

  it('rejects an image above the per-file size limit', async () => {
    const oversized = Buffer.concat([pngHeader, Buffer.alloc((5 * 1024 * 1024) + 1)]);
    const response = await postFile(oversized);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'FILE_TOO_LARGE');
  });
});
