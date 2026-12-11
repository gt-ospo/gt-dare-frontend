import React from 'react'
import { EmailVerificationSentResponse } from '@/redux/types/auth'
import { verificationRequestGuidance } from './verificationMessages'

interface ResendVerificationNoticeProps {
  result: EmailVerificationSentResponse
}

const ResendVerificationNotice: React.FC<ResendVerificationNoticeProps> = ({
  result,
}) => (
  <p
    role='status'
    className='mt-3 rounded-md border border-border bg-muted px-4 py-2 text-xs font-medium text-foreground'
  >
    {verificationRequestGuidance(result.emailDeliveryConfigured)}
  </p>
)

export default ResendVerificationNotice
