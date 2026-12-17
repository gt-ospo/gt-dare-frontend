import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AuthCard from '@/components/Auth/AuthCard'
import AuthFormFooter from '@/components/Auth/AuthFormFooter'
import ResendVerificationNotice from '@/components/Auth/ResendVerificationNotice'
import { verificationGuidance } from '@/components/Auth/verificationMessages'
import { useAppDispatch } from '@/redux/hooks'
import { resendVerification } from '@/redux/asyncThunks/user'
import { EmailVerificationSentResponse } from '@/redux/types/auth'

const SignupPendingScreen = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const dispatch = useAppDispatch()
  const email =
    typeof location.state?.email === 'string' ? location.state.email : undefined
  const [result, setResult] = useState<EmailVerificationSentResponse | null>(
    null
  )
  const [sending, setSending] = useState(false)
  const [resendError, setResendError] = useState(false)
  const configured =
    result?.emailDeliveryConfigured ?? location.state?.emailDeliveryConfigured

  const resend = async () => {
    if (!email || sending) return
    setSending(true)
    setResendError(false)
    setResult(null)
    try {
      setResult(await dispatch(resendVerification({ email })).unwrap())
    } catch {
      setResendError(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthCard
      title='Account awaiting approval'
      subtitle='Your account has been created. Follow the email verification link and wait for an administrator to approve your request. Neither step alone enables sign-in. We will email you when your account is ready.'
      inputs={[]}
      formikConfig={{ initialValues: {}, onSubmit: () => navigate('/login') }}
      buttonText='Back to login'
      footer={
        <>
          <p className='mt-3 text-sm text-muted-foreground'>
            {verificationGuidance(configured)}
          </p>
          {email && (
            <AuthFormFooter
              text="Didn't receive the verification email?"
              routeText={sending ? 'Requesting…' : 'Resend'}
              onClick={resend}
            />
          )}
          {result && <ResendVerificationNotice result={result} />}
          {resendError && (
            <p role='alert' className='mt-3 text-sm text-destructive'>
              We couldn’t request another email. Please try again or contact
              support.
            </p>
          )}
        </>
      }
    />
  )
}

export default SignupPendingScreen
