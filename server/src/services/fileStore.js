import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { env } from '../config/env.js'

// Use the driver instance Mongoose already connected with. Importing the
// `mongodb` package separately can load a second copy whose Db class fails the
// `instanceof Db` check inside GridFSBucket.
const { GridFSBucket, ObjectId } = mongoose.mongo

const here = path.dirname(fileURLToPath(import.meta.url))

/**
 * Legacy location. Older versions wrote uploads here; new files go to GridFS.
 * It is kept so existing files can still be downloaded or deleted.
 */
export const uploadDir = path.resolve(here, '../../uploads')

const objectIdPattern = /^[a-f0-9]{24}$/i
const legacyNamePattern = /^[a-f0-9-]+\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i

/** True when the stored reference is a GridFS file id (24 hex chars). */
export function isStoredFileId(ref) {
  return typeof ref === 'string' && objectIdPattern.test(ref)
}

/** Resolve a legacy on-disk filename without allowing path traversal. */
export function safeUploadPath(filename) {
  if (!filename || typeof filename !== 'string') return null
  const base = path.basename(filename)
  if (base !== filename || !legacyNamePattern.test(base)) return null
  return path.join(uploadDir, base)
}

function bucket() {
  const db = mongoose.connection.db
  if (!db) throw new Error('MongoDB is not connected.')
  return new GridFSBucket(db, { bucketName: env.gridfs.bucket })
}

/** Keep client-supplied names as metadata only; never as a filesystem path. */
function cleanName(value) {
  return path
    .basename(String(value || 'upload'))
    .replace(/[\r\n"]/g, '')
    .slice(0, 254)
}

export function storeBuffer(buffer, name, contentType) {
  return new Promise((resolve, reject) => {
    const upload = bucket().openUploadStream(cleanName(name), {
      contentType: contentType || 'application/octet-stream',
    })
    upload.on('error', reject)
    upload.on('finish', () => resolve(String(upload.id)))
    upload.end(buffer)
  })
}

/**
 * Store one multer memory file in GridFS. The id is registered on the request
 * so asyncHandler can delete it if the controller fails after the upload.
 */
export async function storeRequestFile(req, file) {
  if (!file?.buffer) return null
  const id = await storeBuffer(file.buffer, file.originalname, file.mimetype)
  if (!Array.isArray(req.storedFileIds)) req.storedFileIds = []
  req.storedFileIds.push(id)
  return id
}

/** Copy a GridFS file so each application owns its own bytes. */
export async function copyStoredFile(ref) {
  if (!isStoredFileId(ref)) return null
  const file = await findStoredFile(ref)
  if (!file) return null
  const chunks = []
  for await (const chunk of bucket().openDownloadStream(file._id)) chunks.push(chunk)
  return storeBuffer(Buffer.concat(chunks), file.filename, file.contentType)
}

export async function findStoredFile(ref) {
  if (!isStoredFileId(ref)) return null
  return bucket().find({ _id: new ObjectId(ref) }).next()
}

/** Delete a GridFS file or a legacy on-disk file. Safe to call twice. */
export async function deleteStoredFile(ref) {
  if (!ref) return

  if (isStoredFileId(ref)) {
    try {
      await bucket().delete(new ObjectId(ref))
    } catch (error) {
      const missing = error.code === 'ENOENT' || /file not found/i.test(error.message || '')
      if (!missing) console.error(`Could not delete GridFS file ${ref}:`, error.message)
    }
    return
  }

  const filePath = safeUploadPath(ref)
  if (!filePath) return
  try {
    await fs.promises.unlink(filePath)
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(`Could not delete ${filePath}:`, error.message)
  }
}

/**
 * Stream a stored file to the response. Returns false when the reference does
 * not resolve to a readable file, so controllers can send a 404.
 */
export async function sendStoredFile(res, ref, { downloadName, inline = false } = {}) {
  res.set('Cache-Control', 'private, no-store')

  if (isStoredFileId(ref)) {
    const file = await findStoredFile(ref)
    if (!file) return false

    const extension = path.extname(file.filename || '').toLowerCase()
    if (file.contentType) res.type(file.contentType)
    else if (extension) res.type(extension)

    if (inline) {
      res.set('Content-Disposition', 'inline')
    } else {
      res.attachment(downloadName || cleanName(file.filename))
    }

    const stream = bucket().openDownloadStream(file._id)
    stream.on('error', (error) => {
      console.error(`Could not stream GridFS file ${ref}:`, error.message)
      res.destroy(error)
    })
    stream.pipe(res)
    return true
  }

  const filePath = safeUploadPath(ref)
  if (!filePath || !fs.existsSync(filePath)) return false

  if (inline) {
    res.type(path.extname(filePath).toLowerCase())
    res.set('Content-Disposition', 'inline')
    res.sendFile(filePath)
  } else {
    res.download(filePath, downloadName)
  }
  return true
}

/**
 * Delete every file this request stored in GridFS. Controllers run after
 * multer has parsed the uploads, so any failure (validation, permissions,
 * database) must remove those bytes instead of leaving orphaned applicant PII.
 * Safe to call when nothing was uploaded.
 */
export async function removeUploadedRequestFiles(req) {
  const ids = Array.isArray(req.storedFileIds) ? req.storedFileIds : []
  await Promise.all(ids.map((id) => deleteStoredFile(id)))
  req.storedFileIds = []
}
