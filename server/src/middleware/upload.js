import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import { env } from '../config/env.js'
import { ApiError } from './error.js'

const here = path.dirname(fileURLToPath(import.meta.url))
export const uploadDir = path.resolve(here, '../../uploads')

fs.mkdirSync(uploadDir, { recursive: true })

const documentTypes = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

const imageTypes = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase()
    cb(null, `${randomUUID()}${extension}`)
  },
})

function makeFilter(types, message) {
  return (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase()
    if (!types[extension] || file.mimetype !== types[extension]) {
      return cb(new ApiError(400, message))
    }
    return cb(null, true)
  }
}

const documentFilter = makeFilter(documentTypes, 'Upload PDF, DOC or DOCX files only.')
const imageFilter = makeFilter(imageTypes, 'Upload a JPG, PNG or WEBP image only.')

export const upload = multer({
  storage,
  fileFilter: documentFilter,
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 4,
    fields: 20,
    parts: 40,
    fieldSize: 10_000,
  },
})

export const applicationUpload = upload.fields([
  { name: 'resume', maxCount: 1 },
  { name: 'additionalFiles', maxCount: 3 },
])

// Extra files an applicant adds after applying. They are appended to the
// latest application so HR sees them in the existing review screen.
export const userDocumentUpload = multer({
  storage,
  fileFilter: documentFilter,
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
    files: 3,
    fields: 20,
    parts: 40,
    fieldSize: 10_000,
  },
}).array('documents', 3)

export const profilePictureUpload = multer({
  storage,
  fileFilter: imageFilter,
  limits: {
    fileSize: env.profilePhotoMaxMb * 1024 * 1024,
    files: 1,
    fields: 20,
    parts: 40,
    fieldSize: 10_000,
  },
}).single('profilePicture')

export function safeUploadPath(filename) {
  if (!filename || typeof filename !== 'string') return null
  const base = path.basename(filename)
  if (base !== filename || !/^[a-f0-9-]+\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i.test(base)) return null
  return path.join(uploadDir, base)
}

/**
 * Deletes every file multer wrote for this request. Controllers run after
 * multer has already written to disk, so any failure (validation, permissions,
 * database) must remove those files instead of leaving orphaned PII behind.
 * Safe to call when nothing was uploaded.
 */
export async function removeUploadedRequestFiles(req) {
  const files = []
  if (Array.isArray(req.files)) files.push(...req.files)
  else if (req.files) files.push(...Object.values(req.files).flat())
  if (req.file) files.push(req.file)

  await Promise.all(
    files
      .filter(Boolean)
      .map(async (file) => {
        const filePath = safeUploadPath(file.filename)
        if (!filePath) return
        try {
          await fs.promises.unlink(filePath)
        } catch (error) {
          if (error.code !== 'ENOENT') console.error(`Could not delete ${filePath}:`, error.message)
        }
      })
  )
}
