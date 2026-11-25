import { Admin } from '../models/Admin.js'
import { ApiError } from '../middleware/error.js'

export async function listAdmins(req, res) {
  const admins = await Admin.find().sort({ createdAt: -1 })
  res.json(admins.map((admin) => admin.toJSON()))
}

export async function getAdmin(req, res) {
  const admin = await Admin.findById(req.params.id)
  if (!admin) throw new ApiError(404, 'HR account not found.')
  res.json(admin.toJSON())
}
