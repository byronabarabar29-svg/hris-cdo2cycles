/*
 * HR employee management is not implemented yet. The routes are wired so the
 * URL paths and admin-only auth are in place; replace these handlers when the
 * feature is built.
 */

function notImplemented(req, res) {
  return res.status(501).json({ message: 'Employee management is not available yet.' });
}

export const getAllEmployees = notImplemented;
export const registerEmployee = notImplemented;
export const editDetails = notImplemented;
export const deleteEmployee = notImplemented;
