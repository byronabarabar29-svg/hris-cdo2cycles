import { Admin } from '../models/Admin.js';
import {
  EMAIL_PATTERN,
  USERNAME_PATTERN,
  escapeRegex,
  pageValue,
  trimmed,
  validPassword,
  validPhone,
} from '../utils/input.js';

function isSelf(req, id) {
  return String(req.user?.id).toLowerCase() === String(id).toLowerCase();
}

function collectFields(body, { partial = false } = {}) {
  const fields = {};
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

  for (const field of ['firstName', 'lastName']) {
    if (source[field] === undefined) continue;
    const value = trimmed(source[field]);
    if (!value) return { error: `${field} is required.` };
    if (value.length > 80) return { error: `${field} must be 80 characters or fewer.` };
    fields[field] = value;
  }

  for (const field of ['username', 'email']) {
    if (source[field] === undefined) continue;
    const value = trimmed(source[field]).toLowerCase();
    if (!partial && !value) return { error: `${field} is required.` };
    if (value && !(field === 'username' ? USERNAME_PATTERN : EMAIL_PATTERN).test(value)) {
      return { error: `Enter a valid ${field}.` };
    }
    if (value) fields[field] = value;
  }

  if (source.phone !== undefined) {
    const phone = trimmed(source.phone);
    if (!validPhone(phone) || phone.length > 24) {
      return { error: 'Enter a valid mobile number, like 0917 123 4567.' };
    }
    fields.phone = phone;
  }

  if (source.department !== undefined) {
    const department = trimmed(source.department);
    if (department.length > 120) return { error: 'Department must be 120 characters or fewer.' };
    fields.department = department;
  }

  if (source.isActive !== undefined) {
    if (typeof source.isActive !== 'boolean' && !['true', 'false'].includes(source.isActive)) {
      return { error: 'isActive must be true or false.' };
    }
    fields.isActive = source.isActive === true || source.isActive === 'true';
  }

  if (source.password !== undefined) {
    if (!validPassword(source.password)) {
      return { error: 'Password must be 8–72 characters long.' };
    }
    fields.password = source.password;
  }

  if (!partial && (!fields.username || !fields.email || !fields.password)) {
    return { error: 'First name, last name, username, email and password are required.' };
  }

  return { fields };
}

async function ensureUnique(fields, excludeId) {
  const checks = [];
  if (fields.username) checks.push({ username: fields.username });
  if (fields.email) checks.push({ email: fields.email });
  if (!checks.length) return null;

  const existing = await Admin.findOne({ $or: checks, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
  if (!existing) return null;
  return 'That username or email is already in use.';
}

/** HR only: paginated staff list. */
export async function listAdmins(req, res) {
  const filter = {};
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  if (typeof req.query.isActive === 'string' && ['true', 'false'].includes(req.query.isActive)) {
    filter.isActive = req.query.isActive === 'true';
  }
  if (q) {
    const search = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ firstName: search }, { lastName: search }, { email: search }, { username: search }];
  }

  const page = pageValue(req.query.page, 1);
  const limit = pageValue(req.query.limit, 25);
  const [admins, total] = await Promise.all([
    Admin.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Admin.countDocuments(filter),
  ]);

  return res.json({ admins, total, page, pages: Math.ceil(total / limit) || 1 });
}

export async function getAdmin(req, res) {
  const admin = await Admin.findById(req.params.id);
  if (!admin) return res.status(404).json({ message: 'Admin not found.' });
  return res.json({ admin });
}

export async function createAdmin(req, res) {
  const { fields, error } = collectFields(req.body);
  if (error) return res.status(400).json({ message: error });

  const uniqueError = await ensureUnique(fields);
  if (uniqueError) return res.status(409).json({ message: uniqueError });

  const admin = await Admin.create(fields);
  return res.status(201).json({ admin });
}

export async function updateAdmin(req, res) {
  const { id } = req.params;
  const admin = await Admin.findById(id).select('+password');
  if (!admin) return res.status(404).json({ message: 'Admin not found.' });

  const { fields, error } = collectFields(req.body, { partial: true });
  if (error) return res.status(400).json({ message: error });
  if (!Object.keys(fields).length) return res.status(400).json({ message: 'No changes were provided.' });

  const uniqueError = await ensureUnique(fields, id);
  if (uniqueError) return res.status(409).json({ message: uniqueError });

  // Do not let the portal lose its last active HR account.
  if (isSelf(req, id) && fields.isActive === false) {
    return res.status(400).json({ message: 'You cannot deactivate your own account.' });
  }
  if (fields.isActive === false && admin.isActive) {
    const active = await Admin.countDocuments({ isActive: true });
    if (active <= 1) return res.status(400).json({ message: 'You cannot deactivate the last HR admin.' });
  }

  for (const [key, value] of Object.entries(fields)) admin[key] = value;
  await admin.save();
  return res.json({ admin });
}

export async function deleteAdmin(req, res) {
  const { id } = req.params;
  if (isSelf(req, id)) {
    return res.status(400).json({ message: 'You cannot delete your own account.' });
  }

  const admin = await Admin.findById(id);
  if (!admin) return res.status(404).json({ message: 'Admin not found.' });

  if (admin.isActive && (await Admin.countDocuments({ isActive: true })) <= 1) {
    return res.status(400).json({ message: 'You cannot delete the last HR admin.' });
  }

  await Admin.deleteOne({ _id: id });
  return res.status(204).end();
}
