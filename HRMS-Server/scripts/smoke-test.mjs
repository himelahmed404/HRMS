const baseUrl = (process.env.HRMS_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')

const results = []
const check = async (name, url, options = {}) => {
  try {
    const response = await fetch(url, options)
    const text = await response.text()
    let body
    try { body = JSON.parse(text) } catch { body = text }
    results.push({ name, status: response.status, ok: response.ok, body })
  } catch (error) {
    results.push({ name, status: 0, ok: false, body: error instanceof Error ? error.message : String(error) })
  }
}

await check('health', `${baseUrl}/api/health`)

const email = process.env.SMOKE_EMAIL
const password = process.env.SMOKE_PASSWORD
let cookies = ''
if (email && password) {
  const loginResponse = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  cookies = loginResponse.headers.get('set-cookie') || ''
  const loginBody = await loginResponse.text()
  results.push({ name: 'login', status: loginResponse.status, ok: loginResponse.ok, body: loginBody })

  const authOptions = { headers: { cookie: cookies } }
  await check('me', `${baseUrl}/api/me`, authOptions)
  await check('employee read', `${baseUrl}/api/employees`, authOptions)
  await check('attendance read', `${baseUrl}/api/attendance/history`, authOptions)
  await check('payroll read', `${baseUrl}/api/payslip/my-payslips`, authOptions)
} else {
  results.push({ name: 'login/me/employee/attendance/payroll', status: 0, ok: false, body: 'Skipped: set SMOKE_EMAIL and SMOKE_PASSWORD to run authenticated smoke checks' })
}

console.log(JSON.stringify(results, null, 2))
