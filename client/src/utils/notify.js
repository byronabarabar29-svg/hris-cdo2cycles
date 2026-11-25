import Swal from 'sweetalert2'

// Blocking feedback popup used for every success/failure alert in the app.
// `text` is plain text, so API values can never be rendered as markup.
export const notify = (icon, title, text = '') =>
  Swal.fire({
    title,
    text,
    icon,
  })

// Shown when an account tries to open a route that is not its own. Text is
// plain text, so nothing from the session or URL is rendered as markup.
export const notifyRestricted = (title, text) =>
  Swal.fire({
    icon: 'warning',
    title,
    text,
    confirmButtonText: 'Got it',
  })
