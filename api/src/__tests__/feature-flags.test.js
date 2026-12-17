import { GraphQLSchema, printSchema } from 'graphql'
import { createQuerySchema } from '../query'
import { createMutationSchema } from '../mutation'
import { FilterValueScalar } from '../scalars/filter-value'

describe('given post-quantum readiness is disabled', () => {
  it('leaves post-quantum fields, enums and tag labels out of the schema', () => {
    const schema = new GraphQLSchema({
      query: createQuerySchema(),
      mutation: createMutationSchema(),
      types: [FilterValueScalar],
    })

    expect(printSchema(schema)).not.toMatch(/pqc|quantum/i)
  })
})
