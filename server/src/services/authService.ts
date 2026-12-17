import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { unauthorized } from '../errors.js';
import { User } from '../models/User.js';

const HASH_ROUNDS = 12;
// Compared when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('unused-password', HASH_ROUNDS);

export async function login(email: string, password: string, jwtSecret: string) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw unauthorized('Email or password is incorrect');

  const token = jwt.sign(
    { userId: user._id.toString(), tokenVersion: user.tokenVersion },
    jwtSecret,
    { subject: user.email, expiresIn: '2h', algorithm: 'HS256' },
  );
  return { token, email: user.email };
}

export async function upsertAdmin(email: string, password: string) {
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);
  await User.updateOne(
    { email: email.toLowerCase() },
    { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
    { upsert: true },
  );
}
