import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDB() {
  mongoose.set('strictQuery', true)
  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 8000,
  })
  console.log('MongoDB connected')
}

// MongoDB creates a database as soon as it has a collection, so there is no
// separate "create database" step. This makes sure every model's collection
// and indexes exist before the app starts serving requests.
export async function ensureDatabase(models = []) {
  const db = mongoose.connection.db
  if (!db) throw new Error('Call connectDB() before ensureDatabase().')

  const existing = new Set((await db.listCollections().toArray()).map((item) => item.name))
  const created = []

  for (const Model of models) {
    const name = Model.collection.name
    if (existing.has(name)) continue

    try {
      await Model.createCollection()
      created.push(name)
    } catch (error) {
      // Another process may have created it between listCollections and here.
      if (error.code !== 48 && error.codeName !== 'NamespaceExists') throw error
    }
  }

  // The original attempt index allowed only one attempt number per application.
  // The three-step pipeline needs attempt numbers to be unique per step, so drop
  // the legacy index before syncing schema indexes.
  const ExamAttempt = models.find((Model) => Model.collection.name === 'examattempts')
  if (ExamAttempt) {
    const indexes = await ExamAttempt.collection.indexes().catch(() => [])
    if (indexes.some((index) => index.name === 'application_1_attempt_1')) {
      await ExamAttempt.collection.dropIndex('application_1_attempt_1').catch(() => {})
    }
  }

  await Promise.all(models.map((Model) => Model.syncIndexes
    ? Model.syncIndexes()
    : Model.createIndexes()))

  if (ExamAttempt) {
    await ExamAttempt.updateMany(
      { step: { $exists: false } },
      { $set: { step: 'legacy' } }
    )
  }

  return { database: mongoose.connection.name, created }
}

export async function disconnectDB() {
  await mongoose.disconnect()
}
