// Each origin previously hosted a different account database. Keep this
// marker stable across rebuilds so a fresh login survives subsequent visits.
const role = import.meta.env.VITE_GT_PORT_ROLE
const marker = 'gt-dare:port-role:v1'

if (
  (role === 'production' &&
    window.location.origin === 'https://gt-dare.pace.gatech.edu:8080') ||
  (role === 'development' &&
    window.location.origin === 'https://gt-dare.pace.gatech.edu:5173')
) {
  try {
    const storage = window.localStorage
    if (storage.getItem(marker) !== role) {
      storage.removeItem('token')
      storage.removeItem('refreshToken')
      storage.removeItem('refresh_token')
      storage.setItem(marker, role)
    }
  } catch {
    const message = 'Allow site storage for GT-DARE and reload to sign in.'
    const root = document.getElementById('root')
    if (root) root.textContent = message
    throw new Error(message)
  }
}
