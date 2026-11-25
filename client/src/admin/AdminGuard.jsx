import { SessionGuard } from '../layout/SessionGuard.jsx'

/** Only HR accounts may enter /admin; everyone else is sent to their own area. */
export const AdminGuard = () => <SessionGuard allow="admin" />
