export const verificationGuidance = (configured?: boolean) =>
  configured === false
    ? "We couldn't confirm that email is ready. Check your inbox, try resending, or contact support."
    : 'Check your inbox for a verification link. If it does not arrive, try resending or contact support.'

export const verificationRequestGuidance = (configured?: boolean) =>
  configured === false
    ? "We couldn't confirm that email is ready. Check your inbox, try again, or contact support."
    : 'If an account needs verification, check your inbox for a link. If it does not arrive, try again or contact support.'
