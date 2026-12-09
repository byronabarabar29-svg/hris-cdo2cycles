// Mirrors server/src/config/roles.js. The server enforces these rules; the
// client only uses them to hide actions a person cannot take.

export const STAFF_ROLES = ["sudo", "rst_admin", "rst_staff"];
export const RANK = { sudo: 3, rst_admin: 2, rst_staff: 1 };
export const ROLE_LABELS = {
  sudo: "Sudo",
  rst_admin: "RST Admin",
  rst_staff: "RST Staff",
};
export const STAFF_STATUS_LABELS = {
  invited: "Invited",
  active: "Active",
  disabled: "Disabled",
};
export const USER_STATUS_LABELS = {
  applicant: "Applicant",
  employee: "Employee",
  former_employee: "Former employee",
};
export const SUFFIXES = ["", "Jr.", "Sr.", "II", "III", "IV", "V"];

export const isStaff = (user) => STAFF_ROLES.includes(user?.role);
export const isManager = (user) =>
  user?.role === "sudo" || user?.role === "rst_admin";

/** Account creation time; falls back to the ObjectId timestamp for old records. */
export function createdTime(account) {
  if (account?.createdAt) return new Date(account.createdAt).getTime();
  const id = String(account?.id || account?._id || "");
  return /^[0-9a-f]{24}$/i.test(id)
    ? parseInt(id.slice(0, 8), 16) * 1000
    : Number.POSITIVE_INFINITY;
}

/** Roles the actor may invite or give: their own role and below (managers only). */
export const assignableRoles = (actor) =>
  isManager(actor)
    ? STAFF_ROLES.filter((role) => RANK[role] <= RANK[actor.role])
    : [];

/** Lower roles always; the same role only when the actor is the older account. */
export function canManage(actor, target) {
  if (!isManager(actor) || !RANK[target?.role] || actor.id === target.id)
    return false;
  if (RANK[actor.role] !== RANK[target.role])
    return RANK[actor.role] > RANK[target.role];
  return createdTime(actor) < createdTime(target);
}

export const fullName = (person) =>
  [person?.firstName, person?.middleName, person?.lastName, person?.suffix]
    .filter(Boolean)
    .join(" ");

/** Same rules as server/src/utils/secureToken.js passwordProblem(). */
export function passwordProblem(password) {
  if (!password || password.length < 10) return "Use at least 10 characters.";
  if (new TextEncoder().encode(password).length > 72)
    return "Password is too long (72 bytes maximum).";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Include at least one letter and one number.";
  }
  return "";
}

/** Date input value (YYYY-MM-DD) from an ISO date string. */
export const toDateInput = (value) => (value ? String(value).slice(0, 10) : "");

/** "Nov 7, 2026" per DESIGN.md §7. Dates are stored as UTC midnight. */
export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
