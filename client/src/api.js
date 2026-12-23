/*
 * Axios wrapper for the Express API.
 *
 * Access tokens stay in memory; the refresh token is an httpOnly cookie.
 * All callers use the `api` object below so
 * token handling, error messages and downloads stay in one place.
 */
import axios from 'axios'

const REFRESH_PATH = '/auth/refresh'
const NO_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/invite/accept',
  '/auth/email/confirm',
])

let accessToken = null

try {
  window.localStorage.removeItem('cdo2cycles.accessToken')
} catch {
  // Storage may be unavailable; access tokens are intentionally memory-only.
}

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token) {
  accessToken = typeof token === 'string' && token ? token : null
}

export function clearAccessToken() {
  setAccessToken(null)
}

const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshPromise = null

function refreshAccessToken() {
  if (!refreshPromise) {
    const rotate = async () => {
      const data = await http.post(REFRESH_PATH)
      setAccessToken(data?.accessToken)
      return data
    }
    const coordinatedRotate = () =>
      typeof navigator !== 'undefined' && navigator.locks?.request
        ? navigator.locks.request('cdo2cycles-refresh-token', rotate)
        : rotate()
    refreshPromise = coordinatedRotate().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

function normalizeError(error) {
  const payload = error.response?.data
  if (payload?.message) return new Error(payload.message)
  if (error.code === 'ECONNABORTED') {
    return new Error('The request timed out. Please try again.')
  }
  if (!error.response) {
    return new Error('Could not reach the server. Check your connection.')
  }
  return new Error(error.message || `Request failed (${error.response.status})`)
}

http.interceptors.response.use(
  (response) =>
    // Downloads need the headers as well as the blob.
    response.config.returnFullResponse ? response : response.data,
  async (error) => {
    const config = error.config
    const path = config?.url || ''
    const canRefresh =
      config &&
      error.response?.status === 401 &&
      !config._retry &&
      !NO_REFRESH_PATHS.has(path)

    if (!canRefresh) throw normalizeError(error)

    config._retry = true
    try {
      await refreshAccessToken()
      return http(config)
    } catch {
      clearAccessToken()
      throw normalizeError(error)
    }
  }
)

async function download(path, fallbackName) {
  const response = await http.get(path, {
    responseType: 'blob',
    returnFullResponse: true,
  })

  const disposition = response.headers?.['content-disposition'] || ''
  const suggested = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1]
  const filename = suggested ? decodeURIComponent(suggested) : fallbackName

  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a tick to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export const api = {
  // Auth
  login: (credentials) =>
    http.post('/auth/login', {
      identifier: credentials.identifier ?? credentials.username ?? credentials.email,
      username: credentials.username,
      email: credentials.email,
      password: credentials.password,
    }),
  register: (payload) => http.post('/auth/register', payload),
  logout: async () => {
    try {
      await http.post('/auth/logout')
    } finally {
      clearAccessToken()
    }
  },
  me: () => http.get('/auth/me'),
  refresh: () => http.post('/auth/refresh'),
  forgotPassword: (payload) => http.post('/auth/forgot-password', payload),
  getPasswordReset: (token) => http.get(`/auth/reset-password/${encodeURIComponent(token)}`),
  resetPassword: (payload) => http.post('/auth/reset-password', payload),

  // Applicant accounts
  listUsers: (params = '') => http.get(`/users${params}`),
  getUser: (id) => http.get(`/users/${id}`),
  updateUser: (id, patch) => http.patch(`/users/${id}`, patch),
  updateCredentials: (id, credentials) => http.patch(`/users/${id}/credentials`, { credentials }),
  getProfilePhoto: (id) => http.get(`/users/${id}/photo`, { responseType: 'blob' }),
  uploadProfilePhoto: (id, file) => {
    const formData = new FormData()
    formData.append('profilePicture', file)
    return http.post(`/users/${id}/photo`, formData)
  },
  deleteUser: (id) => http.delete(`/users/${id}`),

  // Jobs
  listJobs: (params = '') => http.get(`/jobs${params}`),
  getJob: (id) => http.get(`/jobs/${id}`),
  createJob: (job) => http.post('/jobs', job),
  updateJob: (id, patch) => http.patch(`/jobs/${id}`, patch),
  deleteJob: (id) => http.delete(`/jobs/${id}`),

  // Applications
  createApplication: (formData) => http.post('/applications', formData),
  listApplications: (params = '') => http.get(`/applications${params}`),
  myApplications: async () => {
    const data = await http.get('/applications/mine')
    return Array.isArray(data) ? data : Array.isArray(data?.applications) ? data.applications : []
  },
  getApplication: (id) => http.get(`/applications/${id}`),
  updateApplication: (id, patch) => http.patch(`/applications/${id}`, patch),
  getApplicationRemarks: (id) => http.get(`/applications/${id}/remarks`),
  updateApplicationRemarks: (id, text) => http.patch(`/applications/${id}/remarks`, { text }),
  updateApplicationStatus: (id, patch) => http.post(`/applications/${id}/status`, patch),
  grantApplicationReapplication: (id) => http.post(`/applications/${id}/reapplication`),
  markApplicationInReview: (id) => http.post(`/applications/${id}/review`),
  proceedApplication: (id, payload = {}) => http.post(`/applications/${id}/proceed`, payload),
  deleteApplication: (id) => http.delete(`/applications/${id}`),
  downloadResume: (id) => download(`/applications/${id}/resume`, 'resume'),
  downloadAttachment: (id, index) =>
    download(`/applications/${id}/files/${index}`, `attachment-${index}`),
  previewResume: (id) => http.get(`/applications/${id}/resume/preview`, { responseType: 'blob' }),
  previewAttachment: (id, index) =>
    http.get(`/applications/${id}/files/${index}/preview`, { responseType: 'blob' }),
  uploadDocuments: (id, files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('documents', file))
    return http.post(`/applications/mine/${id}/files`, formData)
  },
  updateAppliedPosition: (id, position) =>
    http.patch(`/applications/mine/${id}/position`, { position }),

  // Exam review (server-owned question sets; answers are graded on the API)
  approveCredentials: (id) => http.post(`/exams/applications/${id}/approve-credentials`),
  allowExam: (id) => http.post(`/exams/applications/${id}/allow-exam`),
  allowRoleExam: (id) => http.post(`/exams/applications/${id}/allow-role-exam`),
  getCredentialsReview: (id) => http.get(`/exams/applications/${id}/credentials-review`),
  getExamAttempts: (id) => http.get(`/exams/applications/${id}/attempts`),
  listExamAttempts: (params = '') => http.get(`/exams/attempts${params}`),
  getMyExam: (id) => http.get(`/exams/applications/${id}`),
  startExam: (id, step) => http.post(`/exams/applications/${id}/start`, step ? { step } : {}),

  saveAnswer: (id,index,value) => http.patch(`/exams/applications/${id}/answer`, {index,value}),

  submitExam: (id, answers) => http.post(`/exams/applications/${id}/submit`, { answers }),
  getExamReview: (attemptId) => http.get(`/exams/attempts/${attemptId}/review`),
  grantExamRetake: (attemptId, note) =>
    http.post(`/exams/attempts/${attemptId}/grant-retake`, { note }),

  // Exam builder (HR). Publishing is manager-only on the server.
  listExamRoles: () => http.get('/exams/admin/roles'),
  listAdminExams: () => http.get('/exams/admin/exams'),
  getAdminExam: (id) => http.get(`/exams/admin/exams/${id}`),
  createExam: (payload) => http.post('/exams/admin/exams', payload),
  updateAdminExam: (id, patch) => http.patch(`/exams/admin/exams/${id}`, patch),
  publishExam: (id) => http.post(`/exams/admin/exams/${id}/publish`),
  activateExam: (id) => http.post(`/exams/admin/exams/${id}/activate`),
  newExamVersion: (id) => http.post(`/exams/admin/exams/${id}/new-version`),
  deleteExam: (id) => http.delete(`/exams/admin/exams/${id}`),
  generateExamQuestions: (id, payload) =>
    http.post(`/exams/admin/exams/${id}/generate`, payload, { timeout: 70000 }),

  // Referrals
  createReferral: (referral) => http.post('/referrals', referral),

  // HR statistics
  getStatistics: (params = '') => http.get(`/statistics${params}`),

  // HR activity log (who changed an application status)
  listLogs: (params = '') => http.get(`/logs${params}`),

  // HR staff team (Sudo > RST Admin > RST Staff)
  listAdmins: (params = '') => http.get(`/admins${params}`),

  // Header: people search and the notification bell
  searchPeople: (q, options = {}) => http.get('/search/people', { params: { q }, signal: options.signal }),
  listNotifications: () => http.get('/notifications'),
  notificationSummary: () => http.get('/notifications/summary'),
  markNotificationsRead: () => http.post('/notifications/read'),
  getAdmin: (id) => http.get(`/admins/${id}`),
  inviteStaff: (payload) => http.post('/admins/invite', payload),
  resendInvite: (id) => http.post(`/admins/${id}/resend-invite`),
  revokeInvite: (id) => http.delete(`/admins/${id}/invite`),
  updateStaff: (id, patch) => http.patch(`/admins/${id}`, patch),

  // Own staff account
  getMyAccount: () => http.get('/admins/me'),
  updateMyAccount: (patch) => http.patch('/admins/me', patch),
  changeMyPassword: async (payload) => {
    const data = await http.post('/admins/me/password', payload)
    setAccessToken(data?.accessToken) // other sessions were revoked; keep this one
    return data
  },
  changeMyEmail: (payload) => http.post('/admins/me/email', payload),

  // Public links from emails
  getInvite: (token) => http.get(`/auth/invite/${encodeURIComponent(token)}`),
  acceptInvite: async (payload) => {
    const data = await http.post('/auth/invite/accept', payload)
    setAccessToken(data?.accessToken)
    return data
  },
  confirmEmail: (token) => http.post('/auth/email/confirm', { token }),
}

export default http
