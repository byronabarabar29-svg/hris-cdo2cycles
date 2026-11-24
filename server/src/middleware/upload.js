import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from './error.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.resolve(here, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const allowedExtensions = new Set(['.pdf', '.doc', '.docx']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
  },
});

function acceptFile(req, file, cb) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.has(extension)) return cb(null, true);
  return cb(new HttpError(400, 'Only PDF, DOC and DOCX files are allowed.'));
}

export const upload = multer({
  storage,
  fileFilter: acceptFile,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 4,
  },
});
