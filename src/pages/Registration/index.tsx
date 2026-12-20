import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import AuthCard from '../../components/Auth/AuthCard'
import AuthFormFooter from '../../components/Auth/AuthFormFooter'
import { AppDispatch, RootState } from '../../redux/store'
import { loadSignupOptions } from '@/redux/asyncThunks/accessRequest'
import { userRegister } from '../../redux/asyncThunks/user'
import {
  SignupFormValues,
  signupInitialValues,
  signupValidationSchema,
} from './validation'
import { resetError } from '../../redux/userSlice'

const RegistrationScreen: React.FC = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch<AppDispatch>()
  const approvalEnabled = useSelector(
    (state: RootState) => state.accessRequest.options?.approvalSignupEnabled
  )

  useEffect(() => {
    dispatch(resetError())
    void dispatch(loadSignupOptions())
  }, [dispatch])

  const handleSubmit = async (values: SignupFormValues) => {
    const formData = {
      name: values.name,
      email: values.email,
      password1: values.password1,
      password2: values.password2,
      accessCode: values.accessCode.trim(),
    }

    try {
      const resultAction = await dispatch(userRegister(formData))
      if (userRegister.rejected.match(resultAction)) {
        return
      }
      navigate(
        resultAction.payload.approvalRequired
          ? '/signup-pending'
          : '/confirmation',
        {
          state: {
            email: values.email,
            emailDeliveryConfigured:
              resultAction.payload.emailDeliveryConfigured,
          },
        }
      )
    } catch (err) {
      console.error(err)
    }
  }

  const formikConfig = {
    initialValues: signupInitialValues,
    validationSchema: signupValidationSchema,
    onSubmit: handleSubmit,
  }

  const inputs = [
    { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
    {
      name: 'email',
      label: 'Email Address',
      type: 'email',
      autoComplete: 'email',
    },
    {
      name: 'password1',
      label: 'Password',
      type: 'password',
      autoComplete: 'new-password',
    },
    {
      name: 'password2',
      label: 'Confirm Password',
      type: 'password',
      autoComplete: 'new-password',
    },
    {
      name: 'accessCode',
      label: approvalEnabled ? 'Access Code (optional)' : 'Access Code',
      type: 'text',
      autoComplete: 'off',
    },
  ]

  return (
    <>
      <AuthCard<SignupFormValues>
        title='Create Account'
        subtitle={
          approvalEnabled
            ? 'Have an invitation code? Enter it below. Otherwise, leave it blank to request administrator approval. Both signup paths require email verification.'
            : approvalEnabled === false
              ? 'Enter your invitation code to register. After registering, verify your email address.'
              : 'If you have an invitation code, enter it below.'
        }
        inputs={inputs}
        formikConfig={formikConfig}
        buttonText='Create Account'
        showprivacyPolicy
        footer={
          <>
            {approvalEnabled && (
              <AuthFormFooter
                text='Prefer an invitation code?'
                route='/request-access'
                routeText='Request access'
              />
            )}
            <AuthFormFooter
              text='Already have an account?'
              route='/login'
              routeText='Log in'
            />
          </>
        }
      ></AuthCard>
    </>
  )
}

export default RegistrationScreen
