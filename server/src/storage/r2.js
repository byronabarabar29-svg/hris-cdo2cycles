import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, CopyObjectCommand } from '@aws-sdk/client-s3'
import { env } from '../config/env.js'
import { ApiError } from '../middleware/error.js'

function requireR2Config() {
  const { accountId, accessKeyId, secretAccessKey, bucketName, endpoint } = env.r2
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !endpoint) {
    throw new ApiError(500, 'File storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.')
  }
}

function client() {
  requireR2Config()
  return new S3Client({
    region: 'auto',
    endpoint: env.r2.endpoint,
    credentials: {
      accessKeyId: env.r2.accessKeyId,
      secretAccessKey: env.r2.secretAccessKey,
    },
  })
}

export function r2Bucket() {
  requireR2Config()
  return env.r2.bucketName
}

export async function putObject({ key, body, contentType }) {
  const c = client()
  await c.send(new PutObjectCommand({
    Bucket: r2Bucket(),
    Key: key,
    Body: body,
    ContentType: contentType || 'application/octet-stream',
  }))
}

export async function getObjectStream(key) {
  const c = client()
  const out = await c.send(new GetObjectCommand({
    Bucket: r2Bucket(),
    Key: key,
  }))
  return out.Body
}

export async function deleteObject(key) {
  if (!key) return
  const c = client()
  try {
    await c.send(new DeleteObjectCommand({
      Bucket: r2Bucket(),
      Key: key,
    }))
  } catch (error) {
    console.error(`Could not delete R2 object ${key}:`, error.message)
  }
}

export async function copyObject({ fromKey, toKey }) {
  const c = client()
  const bucket = r2Bucket()
  await c.send(new CopyObjectCommand({
    Bucket: bucket,
    Key: toKey,
    CopySource: `${bucket}/${fromKey}`,
  }))
}
