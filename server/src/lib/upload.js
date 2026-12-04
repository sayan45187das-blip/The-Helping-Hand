import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT =
  process.env.UPLOADS_DIR ||
  (process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', '..', 'uploads'));

const RESOURCE_EXT = new Set([
  '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx',
  '.txt', '.md', '.rtf', '.odt', '.csv', '.zip',
]);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

export const MAX_RESOURCE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export class UploadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Minimal multipart/form-data parser built on Buffers so binary files survive.
 * Returns { fields: {name: string}, files: {name: {filename, mimeType, buffer, size}} }.
 */
export function parseMultipart(buffer, contentType = '') {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!match) throw new UploadError('Invalid upload request.');

  const boundary = Buffer.from(`--${(match[1] || match[2]).trim()}`);
  const fields = {};
  const files = {};
  let pos = 0;

  while (pos < buffer.length) {
    const start = buffer.indexOf(boundary, pos);
    if (start === -1) break;

    const afterBoundary = start + boundary.length;
    if (buffer.slice(afterBoundary, afterBoundary + 2).toString() === '--') break;

    const headerStart = afterBoundary + 2; // skip CRLF
    const headerEnd = buffer.indexOf('\r\n\r\n', headerStart);
    if (headerEnd === -1) break;

    const rawHeaders = buffer.slice(headerStart, headerEnd).toString('utf8');
    const next = buffer.indexOf(boundary, headerEnd + 4);
    if (next === -1) break;

    let content = buffer.slice(headerEnd + 4, next);
    if (content.length >= 2 && content[content.length - 2] === 13 && content[content.length - 1] === 10) {
      content = content.subarray(0, content.length - 2);
    }
    pos = next;

    const nameMatch = /name="([^"]*)"/i.exec(rawHeaders);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    const filenameMatch = /filename="([^"]*)"/i.exec(rawHeaders);

    if (filenameMatch && filenameMatch[1]) {
      const mimeMatch = /content-type:\s*([^\r\n]+)/i.exec(rawHeaders);
      files[name] = {
        filename: filenameMatch[1],
        mimeType: (mimeMatch?.[1] || 'application/octet-stream').trim(),
        buffer: content,
        size: content.length,
      };
    } else {
      fields[name] = content.toString('utf8');
    }
  }

  return { fields, files };
}

export const rawMultipart = express.raw({ type: 'multipart/form-data', limit: '12mb' });

/** Normalises a request into req.fields / req.files whether it was JSON or multipart. */
export function readBody(req, _res, next) {
  try {
    if (Buffer.isBuffer(req.body)) {
      const parsed = parseMultipart(req.body, req.headers['content-type']);
      req.fields = parsed.fields;
      req.files = parsed.files;
    } else {
      req.fields = req.body && typeof req.body === 'object' ? req.body : {};
      req.files = {};
    }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Validates and stores an uploaded file under uploads/<kind>/.
 * Returns the public URL plus the stored path and metadata.
 */
export function saveUpload(file, kind = 'resource') {
  if (!file || !file.buffer?.length) throw new UploadError('No file was uploaded.');

  const ext = path.extname(file.filename || '').toLowerCase();
  if (kind === 'image') {
    if (!IMAGE_EXT.has(ext)) {
      throw new UploadError('Images must be PNG, JPG, WEBP or GIF.');
    }
    if (file.size > MAX_IMAGE_BYTES) throw new UploadError('Image must be 5 MB or smaller.', 413);
  } else {
    if (!RESOURCE_EXT.has(ext)) {
      throw new UploadError(
        'Unsupported file type. Allowed: PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, MD, RTF, ODT, CSV, ZIP.'
      );
    }
    if (file.size > MAX_RESOURCE_BYTES) throw new UploadError('File must be 10 MB or smaller.', 413);
  }

  const dir = path.join(UPLOAD_ROOT, kind === 'image' ? 'images' : 'resources');
  fs.mkdirSync(dir, { recursive: true });

  const storedName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const absolutePath = path.join(dir, storedName);
  fs.writeFileSync(absolutePath, file.buffer);

  const relative = path.posix.join(kind === 'image' ? 'images' : 'resources', storedName);

  return {
    url: `/uploads/${relative}`,
    storagePath: absolutePath,
    fileName: file.filename.slice(0, 200),
    fileType: ext.replace('.', ''),
    fileSize: file.size,
    mimeType: file.mimeType,
  };
}

export function removeUpload(storagePath) {
  if (!storagePath) return;
  try {
    const resolved = storagePath.startsWith('/uploads/')
      ? path.join(UPLOAD_ROOT, storagePath.slice('/uploads/'.length))
      : path.resolve(storagePath);
    if (resolved.startsWith(path.resolve(UPLOAD_ROOT)) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.error('Failed to delete upload:', err.message);
  }
}
