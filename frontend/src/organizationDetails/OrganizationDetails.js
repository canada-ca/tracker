import React, { useEffect } from 'react'
import { useQuery } from '@apollo/client'
import { Trans } from "@lingui/react/macro"
import {
  Box,
  Button,
  Divider,
  Flex,
  Heading,
  IconButton,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  useDisclosure,
} from '@chakra-ui/react'
import { ArrowLeftIcon, CheckCircleIcon } from '@chakra-ui/icons'
import { UserIcon } from '../theme/Icons'
import { Link as RouteLink, useParams, useNavigate } from 'react-router'
import { ErrorBoundary } from 'react-error-boundary'

import { OrganizationDomains } from './OrganizationDomains'
import { OrganizationAffiliations } from './OrganizationAffiliations'
import { OrganizationFindings } from './OrganizationFindings'
import { TieredSummaries } from '../summaries/TieredSummaries'

import { ErrorFallbackMessage } from '../components/ErrorFallbackMessage'
import { LoadingMessage } from '../components/LoadingMessage'
import { useDocumentTitle } from '../utilities/useDocumentTitle'
import { ORG_DETAILS_PAGE, GET_HISTORICAL_ORG_SUMMARIES, IS_USER_SUPER_ADMIN } from '../graphql/queries'
import { RadialBarChart } from '../summaries/RadialBarChart'
import { RequestOrgInviteModal } from '../organizations/RequestOrgInviteModal'
import { useUserVar } from '../utilities/userState'
import { HistoricalSummariesGraph } from '../summaries/HistoricalSummariesGraph'
import useSearchParam from '../utilities/useSearchParam'
import { AggregatedGuidanceSummary } from '../summaries/AggregatedGuidanceSummary'
import PolicyBadges from '../components/PolicyBadges'
import { bool } from 'prop-types'
import { TourComponent } from '../userOnboarding/components/TourComponent'
import { getRangeDates } from '../helpers/getDateRange'

export default function OrganizationDetails({ loginRequired }) {
  const { isLoggedIn } = useUserVar()
  const { orgSlug, activeTab } = useParams()
  const navigate = useNavigate()
  const { isOpen, onOpen, onClose } = useDisclosure()
  const defaultActiveTab = 'summary'
  const { searchValue: progressChartRangeParam, setSearchParams: setProgressChartRangeParam } = useSearchParam({
    name: 'summary-range',
    validOptions: ['last30days', 'lastyear', 'ytd', 'all'],
    defaultValue: 'last30days',
  })
  const { searchValue: sourceParam, setSearchParams: setSourceParam } = useSearchParam({
    name: 'summary-source',
    validOptions: ['live', 'backfill', 'both'],
    defaultValue: 'live',
  })

  useDocumentTitle(`${orgSlug}`)

  const { loading, error, data } = useQuery(ORG_DETAILS_PAGE, { variables: { slug: orgSlug } })
  const userHasPermission = Boolean(data?.organization?.userHasPermission)
  const showFindingsTab = userHasPermission
  const showUsersTab = userHasPermission || !loginRequired
  // Tabs are addressed by index, so this list must match the order of the rendered <Tab>s below.
  const tabNames = [
    'summary',
    'dmarc_phases',
    'domains',
    ...(showFindingsTab ? ['findings'] : []),
    ...(showUsersTab ? ['users'] : []),
  ]
  const { startDate, endDate } = getRangeDates(progressChartRangeParam)

  const { data: superAdminData } = useQuery(IS_USER_SUPER_ADMIN)
  const isSuperAdmin = Boolean(superAdminData?.isUserSuperAdmin)
  const showLive = !isSuperAdmin || sourceParam !== 'backfill'
  const showBackfill = isSuperAdmin && (sourceParam === 'backfill' || sourceParam === 'both')

  const { data: orgSummariesData, loading: orgSummariesLoading } = useQuery(GET_HISTORICAL_ORG_SUMMARIES, {
    variables: { orgSlug, startDate, endDate, sortDirection: 'DESC', source: 'LIVE' },
    errorPolicy: 'ignore', // allow partial success
    skip: !showLive,
  })
  const { data: backfillSummariesData, loading: backfillLoading } = useQuery(GET_HISTORICAL_ORG_SUMMARIES, {
    variables: { orgSlug, startDate, endDate, sortDirection: 'DESC', source: 'REBUILD' },
    errorPolicy: 'ignore', // allow partial success
    skip: !showBackfill,
  })

  const liveOrgData = orgSummariesData?.findOrganizationBySlug?.historicalSummaries
  const backfillOrgData = backfillSummariesData?.findOrganizationBySlug?.historicalSummaries
  let graphData = liveOrgData
  let overlayData = null
  if (showBackfill && sourceParam === 'backfill') {
    graphData = backfillOrgData
  } else if (showBackfill && sourceParam === 'both') {
    overlayData = backfillOrgData
  }
  const histSummariesLoading = (showLive && orgSummariesLoading) || (showBackfill && backfillLoading)

  const activeTabIsValid = Boolean(activeTab) && tabNames.includes(activeTab)
  useEffect(() => {
    // Wait for the organization to load: which tabs exist depends on the user's permission.
    if (loading) return
    if (!activeTabIsValid) {
      navigate(`/organizations/${orgSlug}/${defaultActiveTab}`, { replace: true })
    }
  }, [loading, activeTabIsValid, navigate, orgSlug, defaultActiveTab])

  if (loading) {
    return (
      <LoadingMessage>
        <Trans>Organization Details</Trans>
      </LoadingMessage>
    )
  }

  if (error) {
    return <ErrorFallbackMessage error={error} />
  }

  const orgName = data?.organization?.name ?? ''
  const changeActiveTab = (index) => {
    const tab = tabNames[index]
    if (activeTab !== tab) {
      const searchParams = new URLSearchParams(window.location.search)
      navigate(`/organizations/${orgSlug}/${tab}?${searchParams.toString()}`)
    }
  }

  return (
    <Box w="100%">
      <TourComponent />
      <Flex flexDirection="row" align="center" mb="4" flexWrap={{ base: 'wrap', md: 'nowrap' }}>
        <IconButton
          icon={<ArrowLeftIcon />}
          as={RouteLink}
          to={'/organizations'}
          color="gray.900"
          fontSize="2xl"
          aria-label="back to organizations"
          mr="0.5rem"
          order={0}
        />
        <Heading
          as="h1"
          textAlign={{ base: 'center', md: 'left' }}
          mr={{ base: '0', md: '0.5rem' }}
          order={{ base: 2, md: 1 }}
          flexBasis={{ base: '100%', md: 'auto' }}
        >
          <Flex align="center">
            {orgName}
            {data?.organization?.verified && <CheckCircleIcon ml="1" color="blue.500" boxSize="icons.lg" />}
            <PolicyBadges policies={data?.organization?.policies} ml="1" fontSize="md" />
          </Flex>
        </Heading>
        {isLoggedIn() && !data?.organization?.userHasPermission && (
          <>
            <Button ml="auto" order={{ base: 2, md: 1 }} variant="primary" onClick={onOpen}>
              <Trans>Request Invite</Trans>
              <UserIcon ml="1" color="white" boxSize="icons.md" />
            </Button>
            <RequestOrgInviteModal
              onClose={onClose}
              isOpen={isOpen}
              orgId={data?.organization?.id}
              orgName={data?.organization?.name}
            />
          </>
        )}
      </Flex>
      <Tabs
        isFitted
        variant="enclosed-colored"
        index={tabNames.indexOf(activeTab) > -1 ? tabNames.indexOf(activeTab) : 0}
        onChange={(i) => changeActiveTab(i)}
      >
        <TabList mb="4">
          <Tab borderTopWidth="4px">
            <Trans>Summaries</Trans>
          </Tab>
          <Tab borderTopWidth="4px">
            <Trans>DMARC Phases</Trans>
          </Tab>
          <Tab borderTopWidth="4px">
            <Trans>Domains</Trans>
          </Tab>
          {showFindingsTab && (
            <Tab borderTopWidth="4px">
              <Trans>Findings</Trans>
            </Tab>
          )}
          {showUsersTab && (
            <Tab borderTopWidth="4px">
              <Trans>Users</Trans>
            </Tab>
          )}
        </TabList>

        <TabPanels>
          <TabPanel>
            <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
              <TieredSummaries summaries={data?.organization?.summaries} />
            </ErrorBoundary>
            <Divider />
            {histSummariesLoading ? (
              <LoadingMessage height={500} />
            ) : (
              <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
                <HistoricalSummariesGraph
                  data={graphData || []}
                  overlayData={overlayData}
                  isSuperAdmin={isSuperAdmin}
                  sourceParam={sourceParam}
                  setSourceParam={setSourceParam}
                  setRange={setProgressChartRangeParam}
                  selectedRange={progressChartRangeParam}
                  width={1200}
                  height={500}
                  userHasPermission={data?.organization?.userHasPermission}
                />
              </ErrorBoundary>
            )}
            <Divider />
            <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
              <AggregatedGuidanceSummary orgSlug={orgSlug} mt="4" className="aggregated-guidance-summary" />
            </ErrorBoundary>
          </TabPanel>
          <TabPanel>
            <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
              <Box>
                <Text fontSize="3xl">
                  <Trans>DMARC Phases</Trans>
                </Text>
                <RadialBarChart height={600} width={600} data={data?.organization?.summaries?.dmarcPhase?.categories} />
              </Box>
            </ErrorBoundary>
          </TabPanel>
          <TabPanel>
            <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
              <OrganizationDomains
                orgSlug={orgSlug}
                orgName={orgName}
                userHasPermission={data?.organization?.userHasPermission}
                availableTags={data?.organization?.availableTags || []}
                negativeFindings={data?.organization?.summaries?.negativeFindings?.guidanceTags}
              />
            </ErrorBoundary>
          </TabPanel>
          {showFindingsTab && (
            <TabPanel>
              <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
                {/* Only fetch findings once the tab is opened; panels are otherwise all mounted on load. */}
                {activeTab === 'findings' && <OrganizationFindings orgSlug={orgSlug} />}
              </ErrorBoundary>
            </TabPanel>
          )}
          {showUsersTab && (
            <TabPanel>
              <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>
                <OrganizationAffiliations orgSlug={orgSlug} />
              </ErrorBoundary>
            </TabPanel>
          )}
        </TabPanels>
      </Tabs>
    </Box>
  )
}

OrganizationDetails.propTypes = {
  loginRequired: bool,
}
