export const PASSWORD_PATTERN =
  "(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{12,128}"

export const passwordMeetsPolicy = (password: string): boolean =>
  password.length >= 12 &&
  password.length <= 128 &&
  /[a-z]/.test(password) &&
  /[A-Z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[^A-Za-z0-9]/.test(password)

export const PASSWORD_POLICY_LABEL =
  'Use 12-128 characters with uppercase, lowercase, a number, and a symbol.'
