export const PASSWORD_POLICY_MESSAGE =
  'Password must be 12-128 characters and include uppercase, lowercase, number, and symbol characters.'

export const isValidPassword = (value: string): boolean =>
  value.length >= 12 &&
  value.length <= 128 &&
  /[a-z]/.test(value) &&
  /[A-Z]/.test(value) &&
  /\d/.test(value) &&
  /[^A-Za-z0-9]/.test(value)
