import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Admin } from './models/Admin.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/authRoute.js';
import jobRoutes from './routes/jobRoute.js';
import applicationRoutes from './routes/applicationRoute.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applications', applicationRoutes);

app.use(notFound);
app.use(errorHandler);

async function ensureAdmin() {
  const { username, email, password } = env.admin;
  if (!env.bootstrapAdmin || !username || !email || password.length < 8) return;

  const existing = await Admin.findOne({ $or: [{ username }, { email }] });
  if (existing) return;

  await Admin.create({
    firstName: env.admin.firstName,
    lastName: env.admin.lastName,
    username,
    email,
    password,
  });
  console.log(`HR account created: ${username}`);
}

try {
  await connectDB();
  await ensureAdmin();
  app.listen(env.port, () => {
    console.log(`Server is running at http://localhost:${env.port}`);
  });
} catch (error) {
  console.error(`Failed to start server: ${error.message}`);
  process.exit(1);
}

export default app;
