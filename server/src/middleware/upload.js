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
 * Deletes stored uploads by the portable paths saved on a User (see
 * toStoredPath). Paths that resolve outside the uploads folder are ignored so a
 * tampered database value can never delete an unrelated file.
 */
export async function removeStoredFiles(storedPaths) {
  const root = path.resolve(uploadsRoot) + path.sep;

  await Promise.all(
    (storedPaths || [])
      .filter((stored) => typeof stored === 'string' && stored)
      .map(async (stored) => {
        const fullPath = path.resolve(uploadsRoot, stored);
        if (!fullPath.startsWith(root)) return;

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
