import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { theme, ChakraProvider } from '@chakra-ui/react'
import { I18nProvider } from '@lingui/react'
import { i18n } from '@lingui/core'
import matchMediaPolyfill from 'mq-polyfill'
import { makeVar } from '@apollo/client'
import OrganizationDetails from '../OrganizationDetails'
import { UserVarProvider } from '../../utilities/userState'
import { ORG_DETAILS_PAGE, PAGINATED_ORG_FINDINGS } from '../../graphql/queries'
import { TourProvider } from '../../userOnboarding/contexts/TourContext'
matchMediaPolyfill(window)

window
  .matchMedia('(min-width: 920px)') // Create MediaQueryList instance
  .addListener(console.log) // Subscribe to MQ mode changes

/**
 * For dispatching resize event
 * we must implement window.resizeTo in jsdom
 */
window.resizeTo = function resizeTo(width, height) {
  Object.assign(this, {
    innerWidth: width,
    innerHeight: height,
    outerWidth: width,
    outerHeight: height,
  }).dispatchEvent(new this.Event('resize'))
}

describe('<OrganizationDetails />', () => {
  describe('given the url /organisations/tbs-sct-gc-ca', () => {
    const name = 'Treasury Board Secretariat'

    const mocks = [
      {
        request: {
          query: ORG_DETAILS_PAGE,
          variables: { slug: 'tbs-sct-gc-ca' },
        },
        result: {
          data: {
            organization: {
              id: 'ODk3MDg5MzI2MA==',
              name,
              lastRan: 'today',
              acronym: 'TBS',
              domainCount: 1,
              city: 'Ottawa',
              province: 'ON',
              verified: true,
              userHasPermission: false,
              summaries: {
                https: {
                  total: 54386,
                  categories: [
                    {
                      name: 'pass',
                      count: 7435,
                      percentage: 50,
                    },
                    {
                      name: 'fail',
                      count: 7435,
                      percentage: 43.5,
                    },
                  ],
                },
                dmarcPhase: {
                  total: 5355,
                  categories: [
                    {
                      name: 'not implemented',
                      count: 611,
                      percentage: 11.409897292250234,
                    },
                    {
                      name: 'assess',
                      count: 410,
                      percentage: 7.65639589169001,
                    },
                    {
                      name: 'deploy',
                      count: 1751,
                      percentage: 32.698412698412696,
                    },
                    {
                      name: 'enforce',
                      count: 1248,
                      percentage: 23.30532212885154,
                    },
                    {
                      name: 'maintain',
                      count: 1335,
                      percentage: 24.92997198879552,
                    },
                  ],
                },
              },
              affiliations: {
                totalCount: 5,
                edges: [
                  {
                    node: {
                      id: 'ABCDEF38924712398',
                    },
                  },
                ],
              },
            },
          },
        },
      },
    ]

    const router = createMemoryRouter(
      [
        {
          path: '/organizations/:orgSlug/:activeTab?',
          element: <OrganizationDetails />,
        },
      ],
      {
        initialEntries: ['/organizations/tbs-sct-gc-ca'],
        initialIndex: 0,
      },
    )

    it('displays details using the tbs-sct-gc-ca slug', async () => {
      window.resizeTo(1024, 768)

      const { getByText } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: null,
                  tfaSendMethod: null,
                  userName: null,
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(getByText(name)).toBeInTheDocument()
        expect(getByText('Summaries')).toBeInTheDocument()
      })
    })
    it('displays the request invite button for unaffiliated users', async () => {
      window.resizeTo(1024, 768)

      const { queryByRole, getByText } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: 'asdf1234',
                  tlfaSendMethod: null,
                  userName: 'justauser',
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>{' '}
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(getByText(name)).toBeInTheDocument()
        expect(getByText('Summaries')).toBeInTheDocument()
      })

      const requestInviteButton = queryByRole('button', { name: /Request Invite/ })
      expect(requestInviteButton).toBeInTheDocument()
    })
    it('does not display the users tab for unaffiliated users', async () => {
      const { queryByRole } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: 'asdf1234',
                  tlfaSendMethod: null,
                  userName: 'justauser',
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(queryByRole('tab', { name: 'Users' })).not.toBeInTheDocument()
      })
    })
  })
  describe('for a non-admin user', () => {
    const mocks = [
      {
        request: {
          query: ORG_DETAILS_PAGE,
          variables: {
            slug: 'treasury-board-of-canada-secretariat',
          },
        },
        result: {
          data: {
            organization: {
              id: 'b3JnYW5pemF0aW9uczoyMTY2MDUy',
              name: 'Treasury Board of Canada Secretariat',
              lastRan: 'today',
              acronym: 'TBS',
              domainCount: 82,
              city: 'Ottawa',
              province: 'Ontario',
              verified: true,
              userHasPermission: true,
              summaries: {
                https: {
                  total: 82,
                  categories: [
                    {
                      name: 'pass',
                      count: 5,
                      percentage: 6.1,
                      __typename: 'SummaryCategory',
                    },
                    {
                      name: 'fail',
                      count: 77,
                      percentage: 93.9,
                      __typename: 'SummaryCategory',
                    },
                  ],
                  __typename: 'CategorizedSummary',
                },
                dmarcPhase: {
                  total: 5355,
                  categories: [
                    {
                      name: 'not implemented',
                      count: 611,
                      percentage: 11.409897292250234,
                      __typename: 'SummaryCategory',
                    },
                    {
                      name: 'assess',
                      count: 410,
                      percentage: 7.65639589169001,
                      __typename: 'SummaryCategory',
                    },
                    {
                      name: 'deploy',
                      count: 1751,
                      percentage: 32.698412698412696,
                      __typename: 'SummaryCategory',
                    },
                    {
                      name: 'enforce',
                      count: 1248,
                      percentage: 23.30532212885154,
                      __typename: 'SummaryCategory',
                    },
                    {
                      name: 'maintain',
                      count: 1335,
                      percentage: 24.92997198879552,
                      __typename: 'SummaryCategory',
                    },
                  ],
                  __typename: 'CategorizedSummary',
                },
                __typename: 'OrganizationSummary',
              },
              affiliations: null,
              __typename: 'Organization',
            },
          },
        },
      },
    ]

    const router = createMemoryRouter(
      [
        {
          path: '/organizations/:orgSlug/:activeTab?',
          element: <OrganizationDetails />,
        },
      ],
      {
        initialEntries: ['/organizations/treasury-board-of-canada-secretariat'],
        initialIndex: 0,
      },
    )

    it('displays details using the treasury-board-of-canada-secretariat slug', async () => {
      window.resizeTo(1024, 768)

      const { queryByText } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: 'asdf1234',
                  tlfaSendMethod: null,
                  userName: 'justauser',
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(queryByText(/Ottawa/)).not.toBeInTheDocument()
      })
    })
    it('does not display the request invite button for affiliated users', async () => {
      const { queryByText } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: 'asdf1234',
                  tlfaSendMethod: null,
                  userName: 'justauser',
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(queryByText(/Request Invite/)).not.toBeInTheDocument()
      })
    })
    it('displays the users tab for affiliated users', async () => {
      const { queryByRole } = render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={mocks} addTypename={false}>
              <UserVarProvider
                userVar={makeVar({
                  jwt: 'asdf1234',
                  tlfaSendMethod: null,
                  userName: 'justauser',
                })}
              >
                <TourProvider>
                  <RouterProvider router={router}>
                    <OrganizationDetails />
                  </RouterProvider>
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )

      await waitFor(() => {
        expect(queryByRole('tab', { name: 'Users' })).toBeInTheDocument()
      })
    })
  })
  describe('the findings tab', () => {
    const slug = 'findings-org'
    const orgName = 'Findings Organization'

    const orgMock = (userHasPermission) => ({
      request: { query: ORG_DETAILS_PAGE, variables: { slug } },
      result: {
        data: {
          organization: {
            id: 'org-findings',
            name: orgName,
            acronym: 'FO',
            verified: false,
            userHasPermission,
            policies: null,
            summaries: null,
            availableTags: [],
          },
        },
      },
    })

    const findingsMock = {
      request: {
        query: PAGINATED_ORG_FINDINGS,
        variables: {
          first: 10,
          orgSlug: slug,
          orderBy: { field: 'LAST_SEEN', direction: 'DESC' },
          search: '',
          filters: {},
        },
      },
      result: jest.fn(() => ({
        data: {
          findOrganizationBySlug: {
            id: 'org-findings',
            findings: {
              totalCount: 0,
              pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null },
              edges: [],
            },
          },
        },
      })),
    }

    const renderAt = ({ path, userHasPermission, loginRequired = true }) => {
      const router = createMemoryRouter(
        [
          {
            path: '/organizations/:orgSlug/:activeTab?',
            element: <OrganizationDetails loginRequired={loginRequired} />,
          },
        ],
        { initialEntries: [path], initialIndex: 0 },
      )
      render(
        <ChakraProvider theme={theme}>
          <I18nProvider i18n={i18n}>
            <MockedProvider mocks={[orgMock(userHasPermission), findingsMock]} addTypename={false}>
              <UserVarProvider userVar={makeVar({ jwt: 'asdf1234', tfaSendMethod: null, userName: 'justauser' })}>
                <TourProvider>
                  <RouterProvider router={router} />
                </TourProvider>
              </UserVarProvider>
            </MockedProvider>
          </I18nProvider>
        </ChakraProvider>,
      )
      return router
    }

    beforeEach(() => {
      findingsMock.result.mockClear()
    })

    it('is not shown to users without permission', async () => {
      renderAt({ path: `/organizations/${slug}/summary`, userHasPermission: false })

      expect(await screen.findByText(orgName)).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Domains' })).toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: 'Findings' })).not.toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: 'Users' })).not.toBeInTheDocument()
    })

    it('is shown between Domains and Users for users with permission, without fetching findings', async () => {
      renderAt({ path: `/organizations/${slug}/summary`, userHasPermission: true })

      expect(await screen.findByRole('tab', { name: 'Findings' })).toBeInTheDocument()
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Summaries',
        'DMARC Phases',
        'Domains',
        'Findings',
        'Users',
      ])
      expect(findingsMock.result).not.toHaveBeenCalled()
    })

    it('keeps a deep link to the findings tab and loads the findings', async () => {
      const router = renderAt({ path: `/organizations/${slug}/findings`, userHasPermission: true })

      expect(await screen.findByText('No findings for this organization.')).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'Findings' })).toHaveAttribute('aria-selected', 'true')
      expect(router.state.location.pathname).toBe(`/organizations/${slug}/findings`)
    })

    it('selects the users tab by its own index when the findings tab is hidden', async () => {
      renderAt({ path: `/organizations/${slug}/users`, userHasPermission: false, loginRequired: false })

      expect(await screen.findByRole('tab', { name: 'Users' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.queryByRole('tab', { name: 'Findings' })).not.toBeInTheDocument()
    })

    it('redirects a deep link to the findings tab to the summary for users without permission', async () => {
      const router = renderAt({ path: `/organizations/${slug}/findings`, userHasPermission: false })

      await waitFor(() => expect(router.state.location.pathname).toBe(`/organizations/${slug}/summary`))
      expect(findingsMock.result).not.toHaveBeenCalled()
    })
  })
})
