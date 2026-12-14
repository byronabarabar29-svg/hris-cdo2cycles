import path from 'node:path'
import multer from 'multer'
import { env } from '../config/env.js'
import { ApiError } from './error.js'
<<<<<<< Updated upstream
import { deleteObject } from '../storage/r2.js'
=======

// Files are parsed into memory, then written to GridFS by the controllers via
// services/fileStore.js. Nothing is written to the local filesystem.
const storage = multer.memoryStorage()
>>>>>>> Stashed changes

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

<<<<<<< Updated upstream
const storage = multer.memoryStorage()

=======
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream

export function isValidObjectKey(key) {
  if (!key || typeof key !== 'string') return false
  if (key.includes('..') || key.includes('/') || key.includes('\\')) return false
  return /^[a-f0-9-]+\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i.test(key)
}

export async function removeUploadedRequestFiles(req) {
  const keys = []
  if (Array.isArray(req.uploadedKeys)) keys.push(...req.uploadedKeys)
  if (req.uploadedKey) keys.push(req.uploadedKey)
  await Promise.all(keys.filter(Boolean).map((key) => deleteObject(key)))
}
=======
>>>>>>> Stashed changes
