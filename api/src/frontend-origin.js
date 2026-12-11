const { FRONTEND_HOSTS } = process.env

const frontendHosts = String(FRONTEND_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim().toLowerCase())
  .filter((host) => host !== '')

if (frontendHosts.length === 0) {
  throw new Error('FRONTEND_HOSTS must contain at least one host.')
}

export const getFrontendOrigin = (requestHost) => {
  const host = String(requestHost ?? '').toLowerCase()
  const allowedHost = frontendHosts.find((frontendHost) => frontendHost === host)
  if (allowedHost) return `https://${allowedHost}`
  console.warn(`Host "${host}" is not in FRONTEND_HOSTS, using ${frontendHosts[0]} for email links.`)
  return `https://${frontendHosts[0]}`
}
