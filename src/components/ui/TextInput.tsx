import React, { useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline'
import { Input } from './input'

interface TextInputProps {
  name: string
  label: string
  type: string
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onBlur: (e: React.FocusEvent<HTMLInputElement>) => void
  error?: string | undefined
  autoComplete?: string
}

const TextInput: React.FC<TextInputProps> = ({
  name,
  label,
  type,
  value,
  onChange,
  onBlur,
  error,
  autoComplete,
}) => {
  const [showPassword, setShowPassword] = useState(false)

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword)
  }

  return (
    <div className='relative mb-5 w-full'>
      <label
        htmlFor={name}
        className='block text-sm font-medium text-foreground'
      >
        {label}
      </label>
      <div className='relative'>
        <Input
          id={name}
          name={name}
          type={showPassword && type === 'password' ? 'text' : type}
          autoCapitalize={type === 'email' ? 'none' : undefined}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          className={`w-full border ${error ? 'border-destructive' : 'border-border'} rounded-md bg-input px-3 py-2 text-foreground ${type === 'password' ? 'pr-12' : ''}`}
        />
        {type === 'password' && (
          <button
            type='button'
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className='absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
            onClick={togglePasswordVisibility}
          >
            {showPassword ? (
              <EyeSlashIcon
                className='h-5 w-5 text-foreground'
                aria-hidden='true'
              />
            ) : (
              <EyeIcon className='h-5 w-5 text-foreground' aria-hidden='true' />
            )}
          </button>
        )}
      </div>
      {error && (
        <p className='mt-1 text-xs text-destructive'>{String(error)}</p>
      )}
    </div>
  )
}

export default TextInput
