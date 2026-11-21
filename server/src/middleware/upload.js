import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { env } from '../config/env.js';

export const uploadsRoot = fileURLToPath(new URL('../../uploads', import.meta.url));
const applicationDir = path.join(uploadsRoot, 'applications');

fs.mkdirSync(applicationDir, { recursive: true });

const allowedExtensions = new Set(['.pdf', '.doc', '.docx']);
const allowedMimeTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, applicationDir),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
  },
});

function fileFilter(req, file, cb) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.mimetype)) {
    const error = new Error('Only PDF, DOC or DOCX files are allowed.');
    error.status = 400;
    return cb(error);
  }

  return cb(null, true);
}

export const applyFilesUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 4,
  },
}).fields([
  { name: 'resume', maxCount: 1 },
  { name: 'additionalFiles', maxCount: 3 },
]);

/** Stores a portable path (forward slashes) for the database. */
export function toStoredPath(filePath) {
  return path.relative(uploadsRoot, filePath).split(path.sep).join('/');
}

/**
 * Resolves a portable stored path to an absolute path, but only while it stays
 * inside the uploads folder. A tampered database value can never point at an
 * unrelated file. Returns null for unsafe or missing values.
 */
export function resolveStoredPath(stored) {
  if (typeof stored !== 'string' || !stored) return null;

  const root = path.resolve(uploadsRoot) + path.sep;
  const fullPath = path.resolve(uploadsRoot, stored);
  return fullPath.startsWith(root) ? fullPath : null;
}

/** Deletes stored uploads by the portable paths saved on a User or Application. */
export async function removeStoredFiles(storedPaths) {
  await Promise.all(
    (storedPaths || [])
      .map(resolveStoredPath)
      .filter(Boolean)
      .map(async (fullPath) => {
        try {
          await fs.promises.unlink(fullPath);
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      })
  );
}

/** Removes files already written to disk when the request later fails. */
export async function removeUploadedFiles(files) {
  const uploaded = Object.values(files || {}).flat();
  await Promise.all(
    uploaded.map((file) => fs.promises.unlink(file.path).catch(() => undefined))
  );
}
