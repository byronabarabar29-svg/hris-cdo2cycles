import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { stdin, stdout } from 'node:process';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Admin } from '../models/Admin.js';

/*
 * Creates an HR account. Run from `server/`:
 *   npm run create-admin
 *
 * Any of ADMIN_FIRST_NAME, ADMIN_LAST_NAME, ADMIN_USERNAME, ADMIN_EMAIL and
 * ADMIN_PASSWORD set in server/.env (or the shell) skips its prompt. With all
 * five set the script runs without asking anything. DEV ONLY: change the
 * password right after the first login and never ship default credentials.
 */
async function main() {
  await connectDB();

  // Output goes through a stream we can mute, so a typed password is not echoed.
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) stdout.write(chunk, encoding);
      callback();
    },
  });
  const rl = readline.createInterface({ input: stdin, output, terminal: Boolean(stdin.isTTY) });
  const fromEnvOrAsk = async (envName, label) => process.env[envName] || (await rl.question(label));
  const askPassword = async () => {
    if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
    stdout.write('Password (min 8 chars, hidden): ');
    muted = true;
    try {
      return await rl.question('');
    } finally {
      muted = false;
      stdout.write('\n');
    }
  };

  try {
    const firstName = (await fromEnvOrAsk('ADMIN_FIRST_NAME', 'First name: ')).trim();
    const lastName = (await fromEnvOrAsk('ADMIN_LAST_NAME', 'Last name: ')).trim();
    const username = (await fromEnvOrAsk('ADMIN_USERNAME', 'Username: ')).trim().toLowerCase();
    const email = (await fromEnvOrAsk('ADMIN_EMAIL', 'Email: ')).trim().toLowerCase();
    const password = await askPassword();

    if (process.env.NODE_ENV === 'production' && password === 'ChangeMe!2026') {
      throw new Error('Refusing to create a production account with the default password.');
    }

    if (!firstName || !lastName || !username || !email) {
      throw new Error('First name, last name, username and email are required.');
    }

    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('Password must be 8 to 72 characters.');
    }

    if (process.env.NODE_ENV === 'production' && password.length < 12) {
      throw new Error('Use at least 12 characters for a production HR account.');
    }

    const existing = await Admin.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      throw new Error('That username or email is already in use.');
    }

    await Admin.create({
      firstName,
      lastName,
      username,
      email,
      password,
      department: 'HR',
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
