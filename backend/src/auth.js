import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret';
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, doctor_id: u.doctor_id });

// The user always comes from the signed token + database, never from anything the AI says.
export async function requireAuth(req, res, next) {
  try {
    const { id } = jwt.verify(req.headers.authorization?.replace('Bearer ', '') || '', SECRET);
    const u = await db.get('SELECT * FROM users WHERE id = ?', id);
    if (!u) throw new Error();
    req.user = publicUser(u);
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again.' });
  }
}
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have access to this.' });

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const u = await db.get('SELECT * FROM users WHERE email = ?', email);
  if (!u || !bcrypt.compareSync(String(req.body?.password || ''), u.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }
  res.json({ token: jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' }), user: publicUser(u) });
});

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
