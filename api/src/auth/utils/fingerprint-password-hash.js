import { createHash } from 'crypto'

export const fingerprintPasswordHash = (passwordHash) => {
  return createHash('sha256').update(String(passwordHash)).digest('hex')
}
