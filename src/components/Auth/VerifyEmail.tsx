import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAppDispatch } from '../../redux/hooks'
import AuthCard from './AuthCard'
import { verifyEmailRegistration } from '@/redux/asyncThunks/user'
import { hasSession } from '@/utils/authTokens'

const VerifyEmailScreen = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const key = searchParams.get('key')
  const requestedKey = useRef<string | null>(null)
  const [result, setResult] = useState<{
    key: string
    status: 'success' | 'error'
    alreadyVerified?: boolean
    approvalRequired?: boolean
    errorMessage?: string
  } | null>(null)
  const changedKey = Boolean(
    key && requestedKey.current && key !== requestedKey.current
  )
  const data = key && result?.key === key && !changedKey ? result : null
  const success = data?.status === 'success'
  const failed = data?.status === 'error'
  const message = success
    ? data.approvalRequired
      ? 'Email verified. Administrator approval is still required.'
      : data.alreadyVerified
        ? 'Your email is already verified'
        : 'Email verified successfully'
    : null

  useEffect(() => {
    // Keep the existing one-request-per-mount behavior (including StrictMode).
    if (key && !requestedKey.current) {
      requestedKey.current = key
      dispatch(verifyEmailRegistration({ key }))
        .unwrap()
        .then((data) =>
          setResult({
            key,
            status: 'success',
            alreadyVerified: Boolean(data?.alreadyVerified),
            approvalRequired: Boolean(data?.approvalRequired),
          })
        )
        .catch((reason) =>
          setResult({
            key,
            status: 'error',
            errorMessage:
              typeof reason === 'string' && reason.trim()
                ? reason
                : 'We could not verify your email. Please try again or contact support.',
          })
        )
    }
  }, [key, dispatch])

  useEffect(() => {
    if (!message) return
    const callbackUrl = searchParams.get('callbackurl')
    const timer = setTimeout(() => {
      if (callbackUrl) {
        window.location.href = `${callbackUrl}/login`
      } else if (hasSession()) {
        // A verification can replace the signed-in account. Reload its user
        // and workspace from the cookie before entering protected routes.
        window.location.replace('/dashboard')
      } else {
        navigate(data?.alreadyVerified ? '/' : '/login')
      }
    }, 3000)
    return () => clearTimeout(timer)
  }, [message, navigate, searchParams, data?.alreadyVerified])

  return (
    <AuthCard
      title='Email Verification'
      subtitle={
        !key
          ? 'This verification link is incomplete.'
          : changedKey
            ? 'This link changed. Please open it again.'
            : failed
              ? 'We could not verify your email.'
              : message
                ? data?.approvalRequired
                  ? 'Your email is verified. Please wait for administrator approval before signing in.'
                  : data?.alreadyVerified
                    ? 'Your email is already verified.'
                    : 'Your email has been verified successfully.'
                : 'Verifying your email...'
      }
      subtitleClassName='text-center'
      inputs={[]}
      formikConfig={{ initialValues: {}, onSubmit: () => {} }}
      buttonText=''
      showBackButton={false}
      showForgotPassword={false}
      showprivacyPolicy={false}
      showGlobalError={false}
    >
      {key && !changedKey && !data && (
        <div
          role='status'
          className='flex flex-col items-center justify-center'
        >
          <div className='h-8 w-8 animate-spin rounded-full border-b-2 border-foreground'></div>
          <p className='mt-4 text-muted-foreground'>Verifying your email...</p>
        </div>
      )}
      {(!key || changedKey || failed) && (
        <div
          role='alert'
          className='space-y-3 text-center text-sm text-destructive'
        >
          {failed && <p>{data?.errorMessage}</p>}
          <p>
            Check the link in your email or request another verification email.
            If the problem continues, contact support.
          </p>
          <Link
            className='block font-medium text-primary underline'
            to={hasSession() ? '/dashboard' : '/login'}
          >
            {hasSession()
              ? 'Continue with your current account'
              : 'Back to sign in'}
          </Link>
        </div>
      )}
      {message && (
        <div
          role='status'
          className='flex flex-col items-center gap-2 text-sm text-primary'
        >
          <p>{message}</p>
          <p className='text-center text-muted-foreground'>
            {!searchParams.get('callbackurl') && hasSession()
              ? 'Redirecting to dashboard...'
              : !searchParams.get('callbackurl') && data?.alreadyVerified
                ? 'Redirecting to home page...'
                : 'Redirecting to login...'}
          </p>
        </div>
      )}
    </AuthCard>
  )
}
export default VerifyEmailScreen
