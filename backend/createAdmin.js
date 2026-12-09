// Creates the first admin account (the register page cannot create admins on purpose).
//
//   npm run create-admin                 -> asks for name, email, password
//   npm run create-admin -- --wipe       -> FIRST deletes every document in the database, then creates the admin
//
// Non-interactive use: ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD env vars (and --yes to skip the wipe prompt).
import 'dotenv/config';
import readline from 'node:readline';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import { ensureDefaultTariffs } from './utils/tariff.js';

const args = process.argv.slice(2);
const wipe = args.includes('--wipe');
const assumeYes = args.includes('--yes');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
const ask = (q) => new Promise((res) => rl.question(q, res));

// Reads a password without echoing it to the screen.
const askHidden = (q) =>
  new Promise((res) => {
    if (!process.stdin.isTTY) return rl.question(q, res);
    const original = rl._writeToOutput;
    process.stdout.write(q);
    rl._writeToOutput = () => {};
    rl.question('', (answer) => {
      rl._writeToOutput = original;
      process.stdout.write('\n');
      res(answer);
    });
  });

const fail = async (msg) => {
  console.error(`\n${msg}`);
  rl.close();
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
};

(async () => {
  await connectDB();

  if (wipe) {
    const dbName = mongoose.connection.name;
    if (!assumeYes) {
      const answer = await ask(`This will DELETE ALL DATA in database "${dbName}". Type WIPE to continue: `);
      if (answer.trim() !== 'WIPE') return fail('Cancelled. Nothing was changed.');
    }
    for (const c of await mongoose.connection.db.collections()) await c.deleteMany({});
    console.log(`All data in "${dbName}" deleted.`);
  }

  const name = (process.env.ADMIN_NAME || (await ask('Admin name: '))).trim();
  const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || (await askHidden('Password (min 8 characters): '));

  if (!name) return fail('Name is required.');
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Enter a valid email address.');
  if (password.length < 8) return fail('Password must be at least 8 characters.');
  if (await User.findOne({ email })) return fail(`An account with ${email} already exists.`);

  await ensureDefaultTariffs();
  await User.create({ name, email, password, role: 'admin', isActive: true });
  console.log(`\nAdmin created: ${email}\nYou can now sign in at the login page.`);
  rl.close();
  await mongoose.disconnect();
})().catch((err) => fail(err.message));
