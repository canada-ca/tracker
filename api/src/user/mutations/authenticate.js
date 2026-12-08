import { GraphQLNonNull, GraphQLString, GraphQLInt } from 'graphql'
import { mutationWithClientMutationId } from 'graphql-relay'
import { t } from '@lingui/macro'
import { authenticateUnion } from '../unions'
import { TfaSendMethodEnum } from '../../enums'
import ms from 'ms'

const { REFRESH_KEY, REFRESH_TOKEN_EXPIRY, AUTHENTICATED_KEY, SIGN_IN_KEY, AUTH_TOKEN_EXPIRY } = process.env

export const authenticate = new mutationWithClientMutationId({
  name: 'Authenticate',
  description:
    'This mutation allows users to give their credentials and retrieve a token that gives them access to restricted content.',
  inputFields: () => ({
    sendMethod: {
      type: new GraphQLNonNull(TfaSendMethodEnum),
      description: 'The method that the user wants to receive their authentication code by.',
    },
    authenticationCode: {
      type: new GraphQLNonNull(GraphQLInt),
      description: 'Security code found in text msg, or email inbox.',
    },
    authenticateToken: {
      type: new GraphQLNonNull(GraphQLString),
      description: 'The JWT that is retrieved from the sign in mutation.',
    },
  }),
  outputFields: () => ({
    result: {
      type: authenticateUnion,
      description: 'Authenticate union returning either a `authResult` or `authenticateError` object.',
      resolve: (payload) => payload,
    },
  }),
  mutateAndGetPayload: async (
    args,
    {
      i18n,
      response,
      query,
      collections,
      transaction,
      uuidv4,
      jwt,
      auth: { tokenize, verifyToken },
      loaders: { loadUserByKey },
      validators: { cleanseInput },
    },
  ) => {
    // Cleanse Inputs
    const authenticationCode = args.authenticationCode
    const authenticationToken = cleanseInput(args.authenticateToken)
    const sendMethod = cleanseInput(args.sendMethod)

    // Gather token parameters
    const tokenParameters = verifyToken({
      token: authenticationToken,
      secret: String(SIGN_IN_KEY),
    })

    if (tokenParameters.userKey === 'undefined' || typeof tokenParameters.userKey === 'undefined') {
      console.warn(`Authentication token does not contain the userKey`)
      return {
        _type: 'error',
        code: 400,
        description: i18n._(t`Token value incorrect, please sign in again.`),
      }
    }

    if (typeof tokenParameters.tfaCodeId === 'undefined' || tokenParameters.tfaCodeId === null) {
      console.warn(`Authentication token for user: ${tokenParameters.userKey} does not contain the tfaCodeId`)
      return {
        _type: 'error',
        code: 400,
        description: i18n._(t`Token value incorrect, please sign in again.`),
      }
    }

    const userKey = tokenParameters.userKey
    const tfaCodeId = tokenParameters.tfaCodeId
    const refreshId = uuidv4()
    const loginDate = new Date().toISOString()
    const refreshExpiresAt = new Date(new Date().getTime() + ms(REFRESH_TOKEN_EXPIRY))

    // Setup Transaction
    const trx = await transaction(collections)

    // Compare and consume the code in one write, so cached or concurrent copies of the user cannot reuse it.
    // Every attempt clears the code; a wrong code also counts towards the failed login lockout.
    let attemptCursor
    try {
      attemptCursor = await trx.step(
        () => query`
          WITH users
          FOR u IN users
            FILTER u._key == ${userKey}
            LET attempts = NOT_NULL(u.failedLoginAttempts, 0)
            LET locked = attempts >= 10
            LET ok = !locked
              AND u.tfaCode != null
              AND u.tfaCodePurpose == "signIn"
              AND u.tfaCodeId == ${tfaCodeId}
              AND u.tfaCode == ${authenticationCode}
            UPDATE u WITH (
              ok
                ? MERGE(
                    {
                      tfaCode: null,
                      tfaCodeId: null,
                      tfaCodePurpose: null,
                      failedLoginAttempts: 0,
                      refreshInfo: {
                        refreshId: ${refreshId},
                        rememberMe: u.refreshInfo.rememberMe,
                        expiresAt: ${refreshExpiresAt}
                      },
                      lastLogin: ${loginDate}
                    },
                    ${sendMethod === 'email'} ? { emailValidated: true } : {}
                  )
                : {
                    tfaCode: null,
                    tfaCodeId: null,
                    tfaCodePurpose: null,
                    failedLoginAttempts: locked ? attempts : attempts + 1
                  }
            ) IN users
            RETURN { ok, locked, user: MERGE({ id: NEW._key, _type: "user" }, NEW) }
        `,
      )
    } catch (err) {
      console.error(`Trx step error occurred when checking tfa code for user: ${userKey} during authentication: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to authenticate. Please try again.`))
    }

    let attempt
    try {
      attempt = await attemptCursor.next()
    } catch (err) {
      console.error(`Cursor error occurred when checking tfa code for user: ${userKey} during authentication: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to authenticate. Please try again.`))
    }

    // Replace with userRequired()
    if (typeof attempt === 'undefined') {
      console.warn(`User: ${userKey} attempted to authenticate, no account is associated with this id.`)
      await trx.abort()
      return {
        _type: 'error',
        code: 400,
        description: i18n._(t`Unable to authenticate. Please try again.`),
      }
    }

    try {
      await trx.commit()
    } catch (err) {
      console.error(`Trx commit error occurred while user: ${userKey} attempted to authenticate: ${err}`)
      await trx.abort()
      throw new Error(i18n._(t`Unable to authenticate. Please try again.`))
    }

    if (attempt.locked) {
      console.warn(`User: ${userKey} tried to authenticate, but has too many login attempts.`)
      return {
        _type: 'error',
        code: 401,
        description: i18n._(t`Too many failed login attempts, please reset your password, and try again.`),
      }
    }

    if (!attempt.ok) {
      console.warn(`User: ${userKey} attempted to authenticate their account, however the tfaCodes did not match.`)
      throw new Error(i18n._(t`Incorrect TFA code. Please sign in again.`))
    }

    // Drop any cached copy so later fields in this request see the updated user
    loadUserByKey.clear(userKey)
    const user = attempt.user

    const token = tokenize({
      expiresIn: AUTH_TOKEN_EXPIRY,
      parameters: { userKey: user._key },
      secret: String(AUTHENTICATED_KEY),
    })

    const refreshToken = tokenize({
      expiresIn: REFRESH_TOKEN_EXPIRY,
      parameters: { userKey: user._key, uuid: refreshId },
      secret: String(REFRESH_KEY),
    })

    // if the user does not want to stay logged in, create http session cookie
    let cookieData = {
      httpOnly: true,
      secure: true,
      sameSite: true,
      expires: 0,
    }

    // if user wants to stay logged in create normal http cookie
    if (user.refreshInfo.rememberMe) {
      const tokenMaxAgeSeconds = jwt.decode(refreshToken).exp - jwt.decode(refreshToken).iat
      cookieData = {
        maxAge: tokenMaxAgeSeconds * 1000,
        httpOnly: true,
        secure: true,
        sameSite: true,
      }
    }

    response.cookie('refresh_token', refreshToken, cookieData)

    console.info(`User: ${user._key} successfully authenticated their account.`)

    return {
      _type: 'authResult',
      token,
      user,
    }
  },
})
