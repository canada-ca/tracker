import { GraphQLNonNull, GraphQLInt } from 'graphql'
import { mutationWithClientMutationId } from 'graphql-relay'
import { t } from '@lingui/macro'

import { verifyPhoneNumberUnion } from '../unions'

export const verifyPhoneNumber = new mutationWithClientMutationId({
  name: 'verifyPhoneNumber',
  description: 'This mutation allows the user to two factor authenticate.',
  inputFields: () => ({
    twoFactorCode: {
      type: new GraphQLNonNull(GraphQLInt),
      description: 'The two factor code that was received via text message.',
    },
  }),
  outputFields: () => ({
    result: {
      type: verifyPhoneNumberUnion,
      description:
        '`VerifyPhoneNumberUnion` returning either a `VerifyPhoneNumberResult`, or `VerifyPhoneNumberError` object.',
      resolve: (payload) => payload,
    },
  }),
  mutateAndGetPayload: async (
    args,
    { i18n, userKey, query, collections, transaction, auth: { userRequired }, loaders: { loadUserByKey } },
  ) => {
    // Cleanse Input
    const twoFactorCode = args.twoFactorCode

    // Get User From DB
    const user = await userRequired()

    if (twoFactorCode.toString().length !== 6) {
      console.warn(
        `User: ${user._key} attempted to two factor authenticate, however the code they submitted does not have 6 digits.`,
      )
      return {
        _type: 'error',
        code: 400,
        description: i18n._(t`Two factor code length is incorrect. Please try again.`),
      }
    }

    // Setup Transaction
    const trx = await transaction(collections)

    // Compare and consume the stored tfa code in a single database write, so that aliased or
    // parallel mutations cannot each compare a guess against the same code. Every attempt, right
    // or wrong, clears the code, so each code sent by text message allows one guess.
    let codeCheck
    try {
      const codeCheckCursor = await trx.step(
        () => query`
          WITH users
          FOR user IN users
            FILTER user._key == ${user._key}
            FILTER user.tfaCode != null
            LET matched = user.tfaCode == ${twoFactorCode}
            UPDATE user WITH (matched
              ? { tfaCode: null, phoneValidated: true, phoneCodeAttempts: 0 }
              : { tfaCode: null, phoneCodeAttempts: TO_NUMBER(user.phoneCodeAttempts) + 1 }
            ) IN users
            RETURN { matched }
        `,
      )
      codeCheck = await codeCheckCursor.next()
    } catch (err) {
      console.error(`Trx step error occurred when upserting the tfaValidate field for ${user._key}: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to two factor authenticate. Please try again.`))
    }

    try {
      await trx.commit()
    } catch (err) {
      console.error(`Trx commit error occurred when upserting the tfaValidate field for ${user._key}: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to two factor authenticate. Please try again.`))
    }

    if (codeCheck?.matched !== true) {
      console.warn(`User: ${user._key} attempted to two factor authenticate, however the tfa codes do not match.`)
      return {
        _type: 'error',
        code: 400,
        description: i18n._(t`Two factor code is incorrect. Please request a new code.`),
      }
    }

    await loadUserByKey.clear(userKey)
    const updatedUser = await loadUserByKey.load(userKey)

    console.info(`User: ${user._key} successfully two factor authenticated their account.`)

    return {
      _type: 'success',
      user: updatedUser,
      status: i18n._(t`Successfully verified phone number, and set TFA send method to text.`),
    }
  },
})
