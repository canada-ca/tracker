import { GraphQLError, Kind } from 'graphql'

// Mutations that check a password or one-time code, or that send an email or text message
// (a code, a verification or reset link, or an invitation) to an address the caller chooses.
// GraphQL aliases let 1 request run the same mutation many times, which would multiply
// guesses (for example of a second-factor code) or messages sent per request.
// No client of this API sends more than 1 of these in an operation.
export const SENSITIVE_MUTATIONS = [
  'authenticate',
  'signIn',
  'signUp',
  'setPhoneNumber',
  'verifyPhoneNumber',
  'sendPasswordResetLink',
  'resetPassword',
  'updateUserPassword',
  'verifyAccount',
  'updateUserProfile',
  'inviteUserToOrg',
  'requestOrgAffiliation',
]

export const SENSITIVE_MUTATION_LIMIT_MESSAGE = 'Query error, only one sensitive mutation is allowed per request.'

export const limitSensitiveMutations =
  (fieldNames = SENSITIVE_MUTATIONS) =>
  (context) => {
    const sensitive = new Set(fieldNames)
    return {
      OperationDefinition(node) {
        if (node.operation !== 'mutation') return

        // Count distinct response keys: fields that share a response key are merged and executed once
        const responseKeys = new Set()
        const visitedFragments = new Set()

        const collect = (selectionSet) => {
          if (!selectionSet) return
          for (const selection of selectionSet.selections) {
            if (selection.kind === Kind.FIELD) {
              if (sensitive.has(selection.name.value)) {
                responseKeys.add(selection.alias ? selection.alias.value : selection.name.value)
              }
            } else if (selection.kind === Kind.INLINE_FRAGMENT) {
              collect(selection.selectionSet)
            } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
              const fragmentName = selection.name.value
              if (visitedFragments.has(fragmentName)) continue
              visitedFragments.add(fragmentName)
              const fragment = context.getFragment(fragmentName)
              if (fragment) collect(fragment.selectionSet)
            }
          }
        }

        collect(node.selectionSet)

        if (responseKeys.size > 1) {
          console.warn(`User attempted to run ${responseKeys.size} sensitive mutations in one request.`)
          context.reportError(new GraphQLError(SENSITIVE_MUTATION_LIMIT_MESSAGE, { nodes: [node] }))
        }
      },
    }
  }
