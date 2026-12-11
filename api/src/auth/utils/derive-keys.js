import { hkdfSync } from 'crypto'

const { AUTHENTICATED_KEY } = process.env

const deriveKey = (keyName) => Buffer.from(hkdfSync('sha256', String(AUTHENTICATED_KEY), '', keyName, 32))

export const passwordResetKey = deriveKey('password-reset')
export const emailVerificationKey = deriveKey('email-verification')
