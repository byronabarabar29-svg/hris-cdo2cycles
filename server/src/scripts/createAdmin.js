import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

/*
 * Creates an HR account. Run from `server/`:
 *   npm run create-admin
 *
 * Set ADMIN_PASSWORD to avoid typing the password into the terminal:
 *   ADMIN_PASSWORD='...' npm run create-admin
 */
async function main() {
  await connectDB();

  const rl = readline.createInterface({ input: stdin, output: stdout });

  try {
    const firstName = (await rl.question('First name: ')).trim();
    const lastName = (await rl.question('Last name: ')).trim();
    const username = (await rl.question('Username: ')).trim().toLowerCase();
    const email = (await rl.question('Email: ')).trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || (await rl.question('Password (min 8 chars): '));

    if (!firstName || !lastName || !username || !email) {
      throw new Error('First name, last name, username and email are required.');
    }

    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters.');
    }

    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      throw new Error('That username or email is already in use.');
    }

    await User.create({
      firstName,
      lastName,
      username,
      email,
      password,
      role: 'admin',
    });

    console.log(`HR account "${username}" created.`);
  } finally {
    rl.close();
    await mongoose.connection.close();
  }
}

main().catch((error) => {
  console.error(`Could not create the HR account: ${error.message}`);
  process.exitCode = 1;
});
