import { Navigate, useLocation } from 'react-router-dom'
import { INTEGRATIONS_PATH } from './paths'

/** Integrations moved under Settings; old /mcp links keep working. */
const LegacyIntegrationsRedirect = () => {
  const { pathname, search, hash } = useLocation()
  // Retain the encoded path rather than rebuilding it from decoded route params.
  const suffix = pathname.slice('/mcp'.length)
  return (
    <Navigate to={`${INTEGRATIONS_PATH}${suffix}${search}${hash}`} replace />
  )
}

export default LegacyIntegrationsRedirect
