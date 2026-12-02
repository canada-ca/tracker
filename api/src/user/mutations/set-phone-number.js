import crypto from 'crypto'
import { GraphQLNonNull } from 'graphql'
import { mutationWithClientMutationId } from 'graphql-relay'
import { GraphQLPhoneNumber } from 'graphql-scalars'
import { t } from '@lingui/macro'

import { setPhoneNumberUnion } from '../unions'

const { CIPHER_KEY } = process.env

const MAX_PHONE_CODE_ATTEMPTS = 5

export const setPhoneNumber = new mutationWithClientMutationId({
  name: 'SetPhoneNumber',
  description:
    'This mutation is used for setting a new phone number for a user, and sending a code for verifying the new number.',
  inputFields: () => ({
    phoneNumber: {
      type: new GraphQLNonNull(GraphQLPhoneNumber),
      description: 'The phone number that the text message will be sent to.',
    },
  }),
  outputFields: () => ({
    result: {
      type: setPhoneNumberUnion,
      description: '`SetPhoneNumberUnion` returning either a `SetPhoneNumberResult`, or `SetPhoneNumberError` object.',
      resolve: (payload) => payload,
    },
  }),
  mutateAndGetPayload: async (
    args,
    {
      i18n,
      query,
      collections,
      transaction,
      auth: { userRequired },
      loaders: { loadUserByKey },
      validators: { cleanseInput },
      notify: { sendAuthTextMsg },
    },
  ) => {
    // Cleanse input
    const phoneNumber = cleanseInput(args.phoneNumber)

    // Get User From Db
    let user = await userRequired()

    // Generate TFA code
    const tfaCode = crypto.randomInt(100000, 1000000)

    // Generate Phone Details
    const phoneDetails = {
      iv: crypto.randomBytes(12).toString('hex'),
    }

    const cipher = crypto.createCipheriv('aes-256-ccm', String(CIPHER_KEY), Buffer.from(phoneDetails.iv, 'hex'), {
      authTagLength: 16,
    })
    let encrypted = cipher.update(phoneNumber, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    phoneDetails.phoneNumber = encrypted
    phoneDetails.tag = cipher.getAuthTag().toString('hex')

    // Set TFA method to backup incase user gets logged out, so they're not locked out of their account
    let tfaSendMethod = 'none'
    if (user.emailValidated && user.tfaSendMethod !== 'none') {
      tfaSendMethod = 'email'
    }

    // Setup Transaction
    const trx = await transaction(collections)

    // Insert TFA code into DB. The attempt limit is checked inside the write so that parallel
    // requests cannot all pass a stale check and each send a text message. A missing counter
    // (null) compares as less than any number, so users without the field are allowed.
    let issuedCode
    try {
      const issuedCursor = await trx.step(
        () => query`
          WITH users
          FOR u IN users
            FILTER u._key == ${user._key}
            FILTER u.phoneCodeAttempts < ${MAX_PHONE_CODE_ATTEMPTS}
            UPDATE u WITH {
              tfaCode: ${tfaCode},
              phoneDetails: ${phoneDetails},
              phoneValidated: false,
              tfaSendMethod: ${tfaSendMethod},
              phoneCodeAttempts: TO_NUMBER(u.phoneCodeAttempts) + 1
            } IN users
            RETURN NEW._key
        `,
      )
      issuedCode = await issuedCursor.next()
    } catch (err) {
      console.error(`Trx step error occurred for user: ${user._key} when upserting phone number information: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to set phone number, please try again.`))
    }

    if (typeof issuedCode === 'undefined') {
      await trx.abort()
      console.warn(`User: ${user._key} tried to set a phone number, but has too many phone code attempts.`)
      return {
        _type: 'error',
        code: 429,
        description: i18n._(t`Too many phone verification attempts, please reset your password, and try again.`),
      }
    }

    try {
      await trx.commit()
    } catch (err) {
      console.error(`Trx commit error occurred for user: ${user._key} when upserting phone number information: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to set phone number, please try again.`))
    }

    // Get newly updated user
    await loadUserByKey.clear(user._key)
    user = await loadUserByKey.load(user._key)

    await sendAuthTextMsg({ user })

    console.info(`User: ${user._key} successfully set phone number.`)
    return {
      _type: 'regular',
      user: user,
      status: i18n._(t`Phone number has been successfully set, you will receive a verification text message shortly.`),
    }
  },
})
