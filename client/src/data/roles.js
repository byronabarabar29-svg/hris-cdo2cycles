// Placeholder content: replace with the real roles once they come from the API.
export const roles = [
  {
    id: 1,
    title: 'Motorcycle Technician',
    department: 'Service department',
    type: 'Full-time',
    location: 'Cagayan de Oro',
    status: { label: 'Hiring now', tone: 'success' },
    summary:
      'Diagnose, service and repair customer motorcycles. Experience with Honda, Yamaha or Suzuki is a plus.',
  },
  {
    id: 2,
    title: 'Sales Associate',
    department: 'Showroom',
    type: 'Full-time',
    location: 'Cagayan de Oro',
    status: { label: 'Hiring now', tone: 'success' },
    summary:
      'Help customers choose the right bike, explain financing options and guide them through the purchase.',
  },
  {
    id: 3,
    title: 'Parts Clerk',
    department: 'Parts counter',
    type: 'Full-time',
    location: 'Cagayan de Oro',
    status: { label: 'Closing soon', tone: 'warning' },
    summary:
      'Manage parts inventory, fulfil orders and help technicians and customers find the right part.',
  },
];

export const roleMeta = (role) =>
  [role.department, role.type, role.location].join(' · ');
