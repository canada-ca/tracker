import React from 'react'
import { ChakraProvider, theme } from '@chakra-ui/react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing'
import { I18nProvider } from '@lingui/react'
import { i18n } from '@lingui/core'
import { MemoryRouter } from 'react-router'

import { OrganizationFindings } from '../OrganizationFindings'
import { PAGINATED_ORG_FINDINGS } from '../../graphql/queries'
import { createCache } from '../../client'

const ORG_SLUG = 'test-org'
const LAST_SEEN_DESC = { field: 'LAST_SEEN', direction: 'DESC' }

const makeFinding = (n) => ({
  __typename: 'AdditionalFinding',
  id: `finding-${n}`,
  source: 'subdomain-takeover',
  subject: `host-${n}.example.ca`,
  findingType: 'subdomain-takeover-cname',
  confidence: 'confirmed',
  reasonCode: `REASON_${n}`,
  firstSeen: '2024-01-01T00:00:00.000Z',
  lastSeen: '2024-01-02T00:00:00.000Z',
  evidence: { recordType: 'CNAME', target: `target-${n}.example.net` },
  attributes: {},
  domain: { __typename: 'Domain', id: `domain-${n}`, domain: `host-${n}.example.ca` },
})

/** Builds a mock for one page. `numbers` are the finding numbers on the page. */
const pageMock = ({
  numbers,
  totalCount = numbers.length,
  hasNextPage = false,
  hasPreviousPage = false,
  first = 10,
  after,
  orderBy = LAST_SEEN_DESC,
  search = '',
  filters = {},
}) => {
  const edges = numbers.map((n) => ({
    __typename: 'AdditionalFindingEdge',
    cursor: `cursor-${n}`,
    node: makeFinding(n),
  }))
  return {
    request: {
      query: PAGINATED_ORG_FINDINGS,
      variables: { orgSlug: ORG_SLUG, first, orderBy, search, filters, ...(after ? { after } : {}) },
    },
    result: jest.fn(() => ({
      data: {
        findOrganizationBySlug: {
          __typename: 'Organization',
          id: 'org-1',
          findings: {
            __typename: 'AdditionalFindingConnection',
            totalCount,
            pageInfo: {
              __typename: 'PageInfo',
              hasNextPage,
              hasPreviousPage,
              startCursor: edges.length ? edges[0].cursor : null,
              endCursor: edges.length ? edges.at(-1).cursor : null,
            },
            edges,
          },
        },
      },
    })),
  }
}

const renderList = (mocks) =>
  render(
    <MockedProvider mocks={mocks} cache={createCache()}>
      <MemoryRouter>
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <OrganizationFindings orgSlug={ORG_SLUG} />
          </I18nProvider>
        </ChakraProvider>
      </MemoryRouter>
    </MockedProvider>,
  )

/** Matches the explanation line, which names the subject once per card. */
const cardFor = (n) => new RegExp(`host-${n}\\.example\\.ca is a CNAME`)

const cardsShown = () => screen.queryAllByRole('heading', { level: 3 }).length

describe('<OrganizationFindings />', () => {
  it('shows a loading message before data arrives', () => {
    renderList([pageMock({ numbers: [1] })])

    expect(screen.getByText(/Loading Findings/)).toBeInTheDocument()
  })

  it('renders a card per finding with a link to its domain', async () => {
    renderList([pageMock({ numbers: [1, 2] })])

    expect(await screen.findByText(cardFor(1))).toBeInTheDocument()
    expect(screen.getByText(cardFor(2))).toBeInTheDocument()
    expect(cardsShown()).toBe(2)
    expect(screen.getByRole('link', { name: 'host-1.example.ca' })).toHaveAttribute(
      'href',
      '/domains/host-1.example.ca/additional-findings',
    )
    expect(screen.getAllByText(/2 total item\(s\)/).length).toBeGreaterThan(0)
  })

  it('shows the empty message when the organization has no findings', async () => {
    renderList([pageMock({ numbers: [] })])

    expect(await screen.findByText('No findings for this organization.')).toBeInTheDocument()
    expect(cardsShown()).toBe(0)
  })

  it('shows the error fallback when the query fails', async () => {
    renderList([{ request: pageMock({ numbers: [] }).request, error: new Error('Network down') }])

    expect(await screen.findByText(/Network down/)).toBeInTheDocument()
  })

  it('searches by domain after the debounce', async () => {
    const searched = pageMock({ numbers: [5], search: 'host-5%' })
    renderList([pageMock({ numbers: [1] }), searched])
    await screen.findByText(cardFor(1))

    await userEvent.type(screen.getByRole('textbox', { name: 'Search-for-field' }), 'host-5%')

    expect(await screen.findByText(cardFor(5), {}, { timeout: 3000 })).toBeInTheDocument()
    expect(searched.result).toHaveBeenCalledTimes(1)
  })

  it('filters by confidence using the API enum value', async () => {
    const filtered = pageMock({ numbers: [3], filters: { confidence: ['PROBABLE'] } })
    renderList([pageMock({ numbers: [1] }), filtered])
    await screen.findByText(cardFor(1))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Confidence:' }), 'probable')

    expect(await screen.findByText(cardFor(3))).toBeInTheDocument()
    expect(filtered.result).toHaveBeenCalledTimes(1)
  })

  it('filters by finding type and combines it with the confidence filter', async () => {
    const byType = pageMock({ numbers: [4], filters: { findingTypes: ['subdomain-takeover-ns'] } })
    const both = pageMock({
      numbers: [6],
      filters: { confidence: ['CONFIRMED'], findingTypes: ['subdomain-takeover-ns'] },
    })
    renderList([pageMock({ numbers: [1] }), byType, both])
    await screen.findByText(cardFor(1))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Finding type:' }), 'subdomain-takeover-ns')
    expect(await screen.findByText(cardFor(4))).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Confidence:' }), 'confirmed')
    expect(await screen.findByText(cardFor(6))).toBeInTheDocument()
    expect(both.result).toHaveBeenCalledTimes(1)
  })

  it('refetches with the selected order field and direction', async () => {
    const byConfidence = pageMock({ numbers: [7], orderBy: { field: 'CONFIDENCE', direction: 'DESC' } })
    const ascending = pageMock({ numbers: [8], orderBy: { field: 'CONFIDENCE', direction: 'ASC' } })
    renderList([pageMock({ numbers: [1] }), byConfidence, ascending])
    await screen.findByText(cardFor(1))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort by field' }), 'CONFIDENCE')
    expect(await screen.findByText(cardFor(7))).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Toggle sort direction' }))
    expect(await screen.findByText(cardFor(8))).toBeInTheDocument()
  })

  it('loads the next page with the end cursor', async () => {
    const pageTwo = pageMock({
      numbers: [6, 7, 8, 9, 10],
      totalCount: 10,
      hasPreviousPage: true,
      first: 5,
      after: 'cursor-5',
    })
    renderList([
      pageMock({ numbers: [1, 2, 3, 4, 5], totalCount: 10, hasNextPage: true }),
      pageMock({ numbers: [1, 2, 3, 4, 5], totalCount: 10, hasNextPage: true, first: 5 }),
      pageTwo,
    ])
    await screen.findByText(cardFor(1))
    await userEvent.selectOptions(screen.getAllByRole('combobox', { name: 'Items per page' })[0], '5')

    await userEvent.click(screen.getAllByRole('button', { name: 'Next page' })[0])

    expect(await screen.findByText(cardFor(6))).toBeInTheDocument()
    expect(screen.queryByText(cardFor(1))).not.toBeInTheDocument()
    await waitFor(() => expect(pageTwo.result).toHaveBeenCalledTimes(1))
  })
})
