import nodemailer from 'nodemailer'
import { env } from '../config/env.js'
import { ApiError } from '../middleware/error.js'
import { ROLE_LABELS } from '../config/roles.js'
import { renderEmail } from './emailTemplate.js'

let transporter = null

const smtpConfigured = () => Boolean(env.smtp.host && env.smtp.user && env.smtp.pass)

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    })
  }
  return transporter
}

/** Logs whether SMTP works. Never throws: the server still starts without email. */
export async function verifyMailer() {
  if (!smtpConfigured()) {
    console.warn(
      env.isProduction
        ? 'WARNING: SMTP is not configured. Staff invites cannot be sent.'
        : 'SMTP not configured: invite and confirmation links will be printed to this console.'
    )
    return
  }
  try {
    await getTransporter().verify()
    console.log('Mail server ready.')
  } catch (error) {
    console.warn(`WARNING: Mail server check failed: ${error.message}`)
  }
}

/** Links always point at the configured client, never at a request's Host header. */
export const clientLink = (pathname, token) =>
  `${env.clientOrigin.replace(/\/$/, '')}${pathname}?token=${encodeURIComponent(token)}`

/** Plain client page link for signed-in applicants (no token in the URL). */
export const clientPage = (pathname) => `${env.clientOrigin.replace(/\/$/, '')}${pathname}`

/** `content` is the options object for renderEmail (see emailTemplate.js). */
async function send({ to, subject, ...content }) {
  const link = content.action?.url
  if (!smtpConfigured()) {
    if (env.isProduction) throw new ApiError(503, 'Email is not set up yet. Ask the system administrator.')
    // Development only: print the message so flows can be tested without SMTP.
    console.log(`\n[mail:dev] To: ${to}\n[mail:dev] Subject: ${subject}${link ? `\n[mail:dev] Link: ${link}` : ''}\n`)
    return
  }
  const { html, text } = renderEmail(content)
  try {
    await getTransporter().sendMail({ from: env.smtp.from, to, subject, text, html })
  } catch (error) {
    console.error(`Email to ${to} failed: ${error.message}`)
    throw new ApiError(502, 'The email could not be sent. Please try again later.')
  }
}

export function sendStaffInvite({ to, firstName, role, invitedBy, token }) {
  return send({
    to,
    subject: 'You are invited to the CDO 2 Cycles HR Careers Portal',
    preheader: `${invitedBy} invited you to the CDO 2 Cycles HR Careers Portal.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `${invitedBy} invited you to join the CDO 2 Cycles HR Careers Portal.`,
      'Open the invitation to enter your full name and choose a password.',
    ],
    details: [
      { label: 'Your role', value: ROLE_LABELS[role] || role },
      { label: 'Link valid for', value: '7 days, one use' },
    ],
    action: { label: 'Accept invitation', url: clientLink('/admin/invite', token) },
    footnote: 'If you were not expecting this invitation, you can ignore this email. Nothing happens until you open the link.',
  })
}

export function sendPasswordReset({ to, firstName, token }) {
  return send({
    to,
    subject: 'Reset your HR Careers Portal password',
    preheader: 'Use this link to choose a new password.',
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: ['We received a request to reset the password for your CDO 2 Cycles HR Careers Portal account.'],
    details: [{ label: 'Link valid for', value: '1 hour, one use' }],
    action: { label: 'Reset password', url: clientLink('/admin/reset-password', token) },
    footnote: 'If you did not ask for this, ignore this email. Your password stays the same.',
  })
}

export function sendApplicantPasswordReset({ to, firstName, token }) {
  return send({
    to,
    subject: 'Reset your CDO 2 Cycles password',
    preheader: 'Use this link to choose a new password.',
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: ['We received a request to reset the password for your CDO 2 Cycles Careers account.'],
    details: [{ label: 'Link valid for', value: '1 hour, one use' }],
    action: { label: 'Reset password', url: clientLink('/reset-password', token) },
    footnote: 'If you did not ask for this, ignore this email. Your password stays the same.',
  })
}

export function sendEmailChangeConfirm({ to, firstName, token }) {
  return send({
    to,
    subject: 'Confirm your new email address',
    preheader: 'Confirm your new email address.',
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: ['You asked to use this address for your CDO 2 Cycles HR Careers Portal account.'],
    details: [{ label: 'Link valid for', value: '24 hours, one use' }],
    action: { label: 'Confirm email', url: clientLink('/admin/confirm-email', token) },
    footnote: 'If this was not you, ignore this email. Your account email stays the same.',
  })
}

export function sendEmailChangedNotice({ to, firstName, newEmail }) {
  return send({
    to,
    subject: 'Your HR Careers Portal email was changed',
    preheader: 'The email on your account was changed.',
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      'The email on your CDO 2 Cycles HR Careers Portal account was changed.',
      'If this was not you, contact your RST Admin right away.',
    ],
    tone: 'warning',
    details: [{ label: 'New email', value: newEmail }],
  })
}

export function sendPasswordChangedNotice({ to, firstName }) {
  return send({
    to,
    subject: 'Your HR Careers Portal password was changed',
    preheader: 'Your password was changed and other sessions were signed out.',
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      'The password on your CDO 2 Cycles HR Careers Portal account was just changed, and your other sessions were signed out.',
      'If this was not you, contact your RST Admin right away.',
    ],
    tone: 'warning',
    details: [{ label: 'What happened', value: 'Password changed' }],
  })
}

/** Credential approval is only step one; the exam opens in a separate HR action. */
export function sendCredentialsApprovedEmail({ to, firstName, position }) {
  return send({
    to,
    subject: 'Your details were approved — CDO 2 Cycles application',
    preheader: `HR approved your details for ${position || 'your applied role'}.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `HR has reviewed and approved your details for ${position || 'your applied role'}.`,
      'HR will let you know when your exam opens. No action is needed from you yet.',
    ],
    footnote: 'You can check the status of your application in your applicant account at any time.',
  })
}

export function sendExamReadyEmail({ to, firstName, position, examUrl }) {
  return send({
    to,
    subject: 'Your exam is ready — CDO 2 Cycles application',
    preheader: `HR has allowed you to take the exam for ${position || 'your applied role'}.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `HR has approved your details and allowed you to take the exam for ${position || 'your applied role'}.`,
      'Open your applicant account to begin the General exam, followed by the IQ and role-based exams in order.',
    ],
    details: [
      { label: 'Your next step', value: 'Take the exam' },
      { label: 'Your exams', value: 'General → IQ → Role-based' },
    ],
    action: { label: 'Open my exam', url: examUrl },
    footnote: 'You can also open the Exam tab in your applicant dashboard at any time.',
  })
}

export function sendRetakeGrantedEmail({ to, firstName, position, examUrl, stepLabel = 'exam' }) {
  return send({
    to,
    subject: 'You have one more chance at your exam — CDO 2 Cycles',
    preheader: `HR gave you a second chance for ${position || 'your applied role'}.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `HR reviewed your ${stepLabel} exam for ${position || 'your applied role'} and has given you one more chance.`,
      'Open your applicant account to take that exam step again.',
    ],
    details: [
      { label: 'Your next step', value: 'Retake the exam' },
      { label: 'Chances left', value: '1' },
    ],
    action: { label: 'Retake my exam', url: examUrl },
    footnote: 'Only one retake is available. HR will decide the next step after your second attempt.',
  })
}

export function sendApplicationRejectedEmail({ to, firstName, position, dashboardUrl }) {
  return send({
    to,
    subject: 'An update on your CDO 2 Cycles application',
    preheader: `There is an update about your application for ${position || 'a role'}.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `Thank you for applying for ${position || 'this role'} at CDO 2 Cycles. After review, we will not be moving your application forward for this role.`,
      'You may apply for other open roles. To apply again for this role, HR must grant you another chance.',
      'You can check your application status in your applicant account.',
    ],
    details: [{ label: 'Application status', value: 'Rejected' }, { label: 'Role', value: position || 'Applied role' }],
    action: dashboardUrl ? { label: 'View application', url: dashboardUrl } : undefined,
    footnote: 'Thank you for your interest in joining CDO 2 Cycles.',
  })
}

export function sendReapplicationGrantedEmail({ to, firstName, position, applyUrl }) {
  return send({
    to,
    subject: 'HR has invited you to apply again',
    preheader: `HR gave you another chance to apply for ${position || 'your role'}.`,
    heading: `Hi ${firstName || 'there'},`,
    paragraphs: [
      `HR has given you one more chance to apply for ${position || 'your previous role'}.`,
      'This invitation is for one application to this role. You may also apply for other open roles.',
    ],
    details: [{ label: 'Your next step', value: 'Submit a new application' }, { label: 'Role', value: position || 'Applied role' }],
    action: applyUrl ? { label: 'Apply again', url: applyUrl } : undefined,
    footnote: 'This invitation can only be used once.',
  })
}
