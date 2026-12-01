import { createHash } from 'crypto'

// Hashes the current password hash. Intended to be used in the password reset flow to ensure the password hasn't
// been changed since the reset link was generated (reset links should only be used once)
export const fingerprintPasswordHash = (passwordHash) => {
  return createHash('sha256').update(String(passwordHash)).digest('hex')
}
