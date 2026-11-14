import mongoose from 'mongoose';
import { env } from './env.js';

// Fail database calls immediately when the client is not connected instead of
// buffering them for 10 seconds. Database-backed routes also return 503 while
// the connection is down.
mongoose.set('bufferCommands', false);

// Avoid an unhandled 'error' event if the connection drops after startup.
// Failures are also reported by the retry loop; keep this log throttled.
let lastConnectionErrorLog = 0;
mongoose.connection.on('error', (error) => {
  const now = Date.now();
  if (now - lastConnectionErrorLog < 60_000) return;

  lastConnectionErrorLog = now;
  console.error(`MongoDB connection error: ${error.message}`);
});

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
