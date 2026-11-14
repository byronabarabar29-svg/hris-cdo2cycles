import { connectDB } from './config/db.js';
import app from './app.js';
import { env } from './config/env.js';

const RETRY_DELAY_MS = 10_000;

const server = app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});

