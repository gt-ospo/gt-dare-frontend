import { Navigate, useLocation } from 'react-router-dom'

interface LegacyRouteRedirectProps {
  to: string
}

/** Keep the original query and fragment when a workspace page has moved. */
const LegacyRouteRedirect = ({ to }: LegacyRouteRedirectProps) => {
  const { search, hash } = useLocation()
  return <Navigate to={`${to}${search}${hash}`} replace />
}

export default LegacyRouteRedirect
