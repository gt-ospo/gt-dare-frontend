import React, { useEffect, useRef, useState } from 'react'
import AuthCard from '../../components/Auth/AuthCard'
import AuthFormFooter from '../../components/Auth/AuthFormFooter'
import ResendVerificationNotice from '../../components/Auth/ResendVerificationNotice'
import {
  LoginFormValues,
  loginInitialValues,
  loginValidationSchema,
} from './validation'
import { useDispatch } from 'react-redux'
import { AppDispatch } from '../../redux/store'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  getUserData,
  userLogin,
  resendVerification,
} from '../../redux/asyncThunks/user'
import { loadSignupOptions } from '@/redux/asyncThunks/accessRequest'
import { resetError } from '../../redux/userSlice'
import { useAppSelector } from '../../redux/hooks'
import { toast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import GTLoginLayout from '@/components/Auth/GTLoginLayout'
import { EmailVerificationSentResponse, SsoConfig } from '@/redux/types/auth'
import { getSsoConfig, SSO_LOGIN_URL } from '@/api/auth'
import { tokenExpirationService } from '@/services/tokenExpirationService'

const SSO_ERROR_MESSAGES: Record<string, string> = {
  domain_not_allowed: "Your account isn't allowed to sign in here.",
  signup_closed:
    "You don't have a DARE account yet. Ask your administrator for access.",
  account_inactive: 'Your DARE account is deactivated.',
  no_email: "Your organization's sign-in didn't share your email address.",
  email_unverified: "Your organization's sign-in didn't verify your email.",
}
const SSO_ERROR_FALLBACK = "Sign-in didn't complete. Please try again."

const LoginScreen: React.FC = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const { user } = useAppSelector((state) => state.user)
  const approvalsEnabled = useAppSelector(
    (state) => state.accessRequest.options?.approvalSignupEnabled === true
  )
  const [resendResult, setResendResult] =
    useState<EmailVerificationSentResponse | null>(null)
  const resendAttempt = useRef(0)

  useEffect(
    () => () => {
      resendAttempt.current += 1
    },
    []
  )
  const [sso, setSso] = useState<SsoConfig | null>(null)
  const [searchParams] = useSearchParams()
  const ssoError = searchParams.get('sso_error')

  useEffect(() => {
    getSsoConfig()
      .then(setSso)
      .catch((error) => console.error('Failed to load SSO config:', error))
  }, [])

  useEffect(() => {
    dispatch(resetError())
    void dispatch(loadSignupOptions())
  }, [dispatch])

  useEffect(() => {
    const checkAndShowToast = () => {
      const sessionExpiredToast = localStorage.getItem('sessionExpiredToast')

      if (sessionExpiredToast) {
        try {
          const toastData = JSON.parse(sessionExpiredToast)

          const currentTime = Date.now()
          const timeDiff = currentTime - toastData.timestamp
          const isRecent = timeDiff < 30000

          if (isRecent) {
            const { dismiss } = toast({
              title: toastData.title,
              description: toastData.description,
              variant: toastData.variant,
              permanent: true, // Make session expired toast permanent
            })
            // The toast stays until closed, so App closes it after sign-in.
            tokenExpirationService.setExpiredToastDismiss(dismiss)
          }

          localStorage.removeItem('sessionExpiredToast')
        } catch (error) {
          console.error('Error parsing session expired toast:', error)
          localStorage.removeItem('sessionExpiredToast')
        }
      }
    }

    checkAndShowToast()

    const timeoutId = setTimeout(() => {
      checkAndShowToast()
    }, 200)

    return () => clearTimeout(timeoutId)
  }, [])

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, navigate])

  const handleSubmit = async (values: LoginFormValues) => {
    resendAttempt.current += 1
    setResendResult(null)
    try {
      await dispatch(userLogin(values)).unwrap()
      await dispatch(getUserData()).unwrap()
    } catch (err) {
      console.error('Login failed:', err)
    }
  }

  const handleFieldChange = (fieldName: string) => {
    if (fieldName === 'email') {
      resendAttempt.current += 1
      setResendResult(null)
    }
  }

  const handleResendVerification = async (values: LoginFormValues) => {
    const attempt = ++resendAttempt.current
    setResendResult(null)
    try {
      const resultAction = await dispatch(resendVerification(values))
      if (
        attempt !== resendAttempt.current ||
        resendVerification.rejected.match(resultAction)
      ) {
        return
      }
      setResendResult(resultAction.payload)
    } catch (error) {
      console.error('Failed to resend verification email:', error)
    }
  }

  const formikConfig = {
    initialValues: loginInitialValues,
    validationSchema: loginValidationSchema,
    onSubmit: handleSubmit,
  }

  const inputs = [
    {
      name: 'email',
      label: 'Email',
      type: 'email',
      autoComplete: 'username',
    },
    {
      name: 'password',
      label: 'Password',
      type: 'password',
      autoComplete: 'current-password',
    },
  ]

  return (
    <GTLoginLayout approvalsEnabled={approvalsEnabled}>
      <AuthCard<LoginFormValues>
        title='Sign in'
        embedded
        inputs={inputs}
        formikConfig={formikConfig}
        buttonText='Sign In'
        showForgotPassword
        onFieldChange={handleFieldChange}
        onResendVerification={handleResendVerification}
        footer={
          <>
            {sso?.enabled && (
              <div className='flex justify-center'>
                <Button asChild variant='outline'>
                  <a href={SSO_LOGIN_URL}>Sign in with {sso.label}</a>
                </Button>
              </div>
            )}
            {ssoError && (
              <p className='mt-3 text-center text-xs font-medium text-destructive'>
                {SSO_ERROR_MESSAGES[ssoError] ?? SSO_ERROR_FALLBACK}
              </p>
            )}
            <AuthFormFooter
              text="Don't have an account?"
              route='/register'
              routeText='Sign up'
            />

            {resendResult && <ResendVerificationNotice result={resendResult} />}
          </>
        }
      />
    </GTLoginLayout>
  )
}

export default LoginScreen
