import { connectDB } from './config/db.js';
import app from './app.js';
import { env } from './config/env.js';

const RETRY_DELAY_MS = 10_000;

app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});

// Keep the API up while MongoDB is down (database routes answer 503) and keep
// retrying until it is reachable.
async function connectWithRetry() {
  try {
    await connectDB();
  } catch (error) {
    console.error(
      `MongoDB is not reachable (${error.message}). Retrying in ${RETRY_DELAY_MS / 1000}s.`
    );
    setTimeout(connectWithRetry, RETRY_DELAY_MS);
  }
}

connectWithRetry();
