import { User } from '../models/User.js';

const PHONE_PATTERN = /^[+()0-9\s-]{7,24}$/;
const ROLES = ['applicant', 'admin'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSelf(req, id) {
  return req.user?.id === String(id);
}

function canManage(req, id) {
  return req.user?.role === 'admin' || isSelf(req, id);
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text.length > maxLength) return null;
  return text;
}

/** HR only: paginated list of applicant and staff accounts. */
export async function listUsers(req, res) {
  const filter = {};
  const role = typeof req.query.role === 'string' ? req.query.role : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';

  if (ROLES.includes(role)) filter.role = role;

  if (q) {
    const search = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ firstName: search }, { lastName: search }, { email: search }, { username: search }];
  }

  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 25, 1), 100);

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({ users, total, page, pages: Math.ceil(total / limit) || 1 });
}

/** HR can read any account; an applicant can read only their own. */
export async function getUser(req, res) {
  const { id } = req.params;

  if (!canManage(req, id)) {
    return res.status(403).json({ message: 'You do not have permission to view that account.' });
  }

  const user = await User.findById(id);
  if (!user) return res.status(404).json({ message: 'User not found.' });

  return res.json({ user });
}

/**
 * Updates profile fields only. Role changes are reserved for HR so an
 * applicant cannot promote themselves.
 */
export async function updateUser(req, res) {
  const { id } = req.params;

  if (!canManage(req, id)) {
    return res.status(403).json({ message: 'You do not have permission to edit that account.' });
  }

  const updates = {};

  for (const field of ['firstName', 'lastName']) {
    if (req.body?.[field] !== undefined) {
      const value = cleanText(req.body[field], 80);
      if (!value) return res.status(400).json({ message: `${field} must be 1–80 characters.` });
      updates[field] = value;
    }
  }

  if (req.body?.phone !== undefined) {
    const phone = cleanText(req.body.phone, 24);
    if (phone === null || (phone && !PHONE_PATTERN.test(phone))) {
      return res.status(400).json({ message: 'Enter a valid mobile number, like 0917 123 4567.' });
    }
    updates.phone = phone;
  }

  if (req.body?.position !== undefined) {
    const position = cleanText(req.body.position, 120);
    if (position === null) {
      return res.status(400).json({ message: 'Position must be 120 characters or fewer.' });
    }
    updates.position = position;
  }

  if (req.body?.role !== undefined) {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Only HR can change account roles.' });
    }
    if (!ROLES.includes(req.body.role)) {
      return res.status(400).json({ message: 'Choose a valid role.' });
    }
    updates.role = req.body.role;
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: 'No changes were provided.' });
  }

  const user = await User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) return res.status(404).json({ message: 'User not found.' });

  return res.json({ user });
}

/** HR only. Admins cannot delete their own account, to avoid locking the portal. */
export async function deleteUser(req, res) {
  const { id } = req.params;

  if (isSelf(req, id)) {
    return res.status(400).json({ message: 'You cannot delete your own account.' });
  }

  const user = await User.findByIdAndDelete(id);
  if (!user) return res.status(404).json({ message: 'User not found.' });

  return res.status(204).end();
}
