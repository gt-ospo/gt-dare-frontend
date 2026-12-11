import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import AuthFormFooter from '../../components/Auth/AuthFormFooter'
import AuthCard from '../../components/Auth/AuthCard'
import ResendVerificationNotice from '../../components/Auth/ResendVerificationNotice'
import { verificationGuidance } from '../../components/Auth/verificationMessages'
import * as Yup from 'yup'
import { AppDispatch } from '../../redux/store'
import { resendVerification } from '../../redux/asyncThunks/user'
import { EmailVerificationSentResponse } from '@/redux/types/auth'

interface EmailConfirmationState {
  email: string
  emailDeliveryConfigured?: boolean
}

const EmailConfirmationScreen: React.FC = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const location = useLocation()
  const state = location.state as EmailConfirmationState | null
  const email = state?.email
  const [resendResult, setResendResult] =
    useState<EmailVerificationSentResponse | null>(null)
  const [sending, setSending] = useState(false)
  const [resendError, setResendError] = useState(false)
  const emailDeliveryConfigured =
    resendResult?.emailDeliveryConfigured ?? state?.emailDeliveryConfigured

  useEffect(() => {
    if (!email) {
      navigate('/login', { replace: true })
    }
  }, [email, navigate])

  const handleResendVerification = async () => {
    if (!email || sending) return
    setSending(true)
    setResendError(false)
    setResendResult(null)
    try {
      setResendResult(await dispatch(resendVerification({ email })).unwrap())
    } catch {
      setResendError(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthCard
      title='Email Confirmation'
      subtitle={`Your account requires email verification before you can sign in. ${verificationGuidance(emailDeliveryConfigured)}`}
      inputs={[]}
      formikConfig={{
        initialValues: {},
        validationSchema: Yup.object({}),
        onSubmit: () => navigate('/login'),
      }}
      buttonText='Back to login'
      showBackButton={false}
      footer={
        <>
          <AuthFormFooter
            text="Didn't receive an email?"
            routeText={sending ? 'Requesting…' : 'Resend'}
            onClick={handleResendVerification}
          />
          {resendResult && <ResendVerificationNotice result={resendResult} />}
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

export default EmailConfirmationScreen
