import React, { useEffect, useState } from 'react'
import { ArrowLeftIcon, StarIcon } from '@chakra-ui/icons'
import {
  Alert,
  AlertDescription,
  AlertIcon,
  AlertTitle,
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  IconButton,
  Link,
  ListItem,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  Tooltip,
  useDisclosure,
  useToast,
} from '@chakra-ui/react'

import { ScanDomainButton } from '../domains/ScanDomainButton'
import { Link as RouteLink, useNavigate, useLocation, useParams } from 'react-router'
import { WebGuidance } from './WebGuidance'
import { EmailGuidance } from './EmailGuidance'
import { t } from '@lingui/core/macro'
import { Trans } from '@lingui/react/macro'
import { useMutation, useQuery } from '@apollo/client'
import { DOMAIN_GUIDANCE_PAGE } from '../graphql/queries'
import { FAVOURITE_DOMAIN } from '../graphql/mutations'
import { LoadingMessage } from '../components/LoadingMessage'
import { ErrorFallbackMessage } from '../components/ErrorFallbackMessage'
import { useUserVar } from '../utilities/userState'

import { ListOf } from '../components/ListOf'
import { RequestOrgInviteModal } from '../organizations/RequestOrgInviteModal'
import { OrganizationCard } from '../organizations/OrganizationCard'
import { ErrorBoundary } from 'react-error-boundary'
import { UserIcon } from '../theme/Icons'
import { useDocumentTitle } from '../utilities/useDocumentTitle'
import { DmarcPhaseStepper } from './DmarcPhaseStepper'
import { AdditionalFindingsList } from './AdditionalFindingsList'

function GuidancePage() {
  const { isOpen, onOpen, onClose } = useDisclosure()
  const { domainSlug: domain, activeTab } = useParams()
  const toast = useToast()
  const tabNames = ['web-guidance', 'email-guidance', 'additional-findings']
  const defaultActiveTab = tabNames[0]

  const { loading, error, data } = useQuery(DOMAIN_GUIDANCE_PAGE, {
    variables: { domain: domain },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  })

  const navigate = useNavigate()
  const location = useLocation()
  const { isLoggedIn, isEmailValidated } = useUserVar()
  const { from, searchParams } = location.state || {
    from: { pathname: '/domains', searchParams: '' },
  }
  const [orgInfo, setOrgInfo] = useState({})

  const formatTimestamp = (ts) => {
    const date = new Date(ts)
    return date.toLocaleString('en-CA', {
      timeZoneName: 'short',
    })
  }

  const {
    id: domainId,
    domain: domainName,
    web: webScan,
    hasDMARCReport,
    dnsScan,
    organizations,
    dmarcPhase,
    rcode,
    status,
    userHasPermission,
    webScanPending,
    wildcardSibling,
    wildcardEntry,
    isInternetServing,
  } = data?.findDomainByDomain || {}

  useDocumentTitle(`${domain}`)

  const changeActiveTab = (index) => {
    const tab = tabNames[index]
    if (activeTab !== tab) {
      navigate(`/domains/${domain}/${tab}`, {
        replace: true,
        state: location.state,
      })
    }
  }

  useEffect(() => {
    if (!activeTab) {
      navigate(`/domains/${domain}/${defaultActiveTab}`, {
        replace: true,
        state: location.state,
      })
    }
  }, [activeTab, navigate, defaultActiveTab])

  const [favouriteDomain, { _loading, _error }] = useMutation(FAVOURITE_DOMAIN, {
    onError: ({ message }) => {
      toast({
        title: t`An error occurred while favouriting a domain.`,
        description: message,
        status: 'error',
        duration: 9000,
        isClosable: true,
        position: 'top-left',
      })
    },
    onCompleted() {
      toast({
        title: t`Favourited Domain`,
        description: t`You have successfully added ${domainName} to myTracker.`,
        status: 'success',
        duration: 9000,
        isClosable: true,
        position: 'top-left',
      })
    },
  })

  if (loading) {
    return (
      <LoadingMessage>
        <Trans>Guidance results</Trans>
      </LoadingMessage>
    )
  }

  const orgNodes = organizations?.edges.map(({ node }) => node)

  let orgList
  if (!userHasPermission) {
    orgList = (
      <ListOf
        elements={orgNodes}
        ifEmpty={() => (
          <Text fontWeight="bold" fontSize="md" textAlign="center">
            <Trans>No Organizations found for this domain.</Trans>
          </Text>
        )}
        mb="4"
      >
        {({ id, name, slug, acronym, domainCount, verified, summaries, userHasPermission }, index) => (
          <ErrorBoundary key={`${slug}:${index}`} ErrorFallbackComponent={ErrorFallbackMessage}>
            <Flex align="center">
              <ListItem mb="3" mr={userHasPermission ? '3rem' : '2'} w="100%">
                <OrganizationCard
                  disableLink={true}
                  id={id}
                  slug={slug}
                  name={name}
                  acronym={acronym}
                  domainCount={domainCount}
                  verified={verified}
                  summaries={summaries}
                />
              </ListItem>
              {isLoggedIn() && !userHasPermission && (
                <>
                  <IconButton
                    aria-label={t`Request Invite`}
                    variant="primary"
                    icon={<UserIcon color="white" boxSize="icons.md" />}
                    onClick={() => {
                      setOrgInfo({ id, name })
                      onOpen()
                    }}
                  />
                  {orgInfo.id === id && (
                    <RequestOrgInviteModal
                      isOpen={isOpen}
                      onClose={onClose}
                      orgId={orgInfo.id}
                      orgName={orgInfo.name}
                    />
                  )}
                </>
              )}
            </Flex>
          </ErrorBoundary>
        )}
      </ListOf>
    )

    return (
      <Box align="center" w="100%" px={4}>
        <Alert status="error" variant="left-accent" mb="6" borderRadius="md">
          <AlertIcon />
          <Box flex="1">
            <AlertTitle fontSize="lg" mb="2">
              <Trans>Unable to retrieve scan data for {domain}.</Trans>
            </AlertTitle>
            <AlertDescription fontSize="md">
              <Trans>
                This may be due to insufficient user privileges or because the domain does not exist in the system.
                <br />
                You can request access to an Organization below to view the Domain results.
              </Trans>
            </AlertDescription>
          </Box>
        </Alert>
        <Text fontWeight="bold" fontSize="lg" textAlign="center" mb="4" mt="4">
          <Trans>Organizations</Trans>
        </Text>
        <ErrorBoundary FallbackComponent={ErrorFallbackMessage}>{orgList}</ErrorBoundary>
      </Box>
    )
  }

  if (error) {
    return <ErrorFallbackMessage error={error} />
  }

  const hasRcodeError = rcode && rcode !== 'NOERROR'

  const rcodeError = (
    <Box fontSize="lg">
      <Flex>
        <Text mr="1">
          <Trans>A DNS request for this service has resulted in the following error code:</Trans>
        </Text>
        <Text fontWeight="bold">{rcode}</Text>
      </Flex>
      <Text>
        <Trans>
          If you believe this could be the result of an issue with the scan, rescan the service using the refresh
          button. If you believe this is because the service no longer exists (NXDOMAIN), this domain should be removed
          from all affiliated organizations.
        </Trans>
      </Text>
    </Box>
  )

  const { results: webResults, timestamp: webTimestamp } = webScan?.edges[0]?.node || {}
  const { node: dnsResults } = dnsScan?.edges[0] || {}

  const hasNoIpAddresses = webResults && webResults.length === 0

  const hasNoDnsScans = !dnsScan || !dnsScan.edges || dnsScan.edges.length === 0

  const noScanData = (
    <Flex fontSize="xl" fontWeight="bold" textAlign="center" px="2" py="1">
      <Text>
        <Trans>
          No scan data is currently available for this service. You may request a scan using the refresh button, or wait
          up to 24 hours for data to refresh.
        </Trans>
      </Text>
    </Flex>
  )

  const noIpAddressData = (
    <>
      {webTimestamp && (
        <Text fontSize="lg" mb="4">
          <Trans>
            <b>Last Scanned:</b> {formatTimestamp(webTimestamp)}
          </Trans>
        </Text>
      )}
      <Flex fontSize="xl" fontWeight="bold" textAlign="center" px="2" py="1">
        <Text>
          <Trans>
            No IP addresses were available to scan for this service. Please check your DNS configuration or contact us
            for assistance.
          </Trans>
        </Text>
      </Flex>
    </>
  )

  const guidanceResults = (
    <Tabs
      isFitted
      variant="enclosed-colored"
      defaultIndex={activeTab ? tabNames.indexOf(activeTab) : tabNames[0]}
      onChange={(i) => changeActiveTab(i)}
      isLazy
    >
      <TabList mb="4">
        <Tab borderTopWidth="0.25">
          <Trans>Web Guidance</Trans>
        </Tab>
        <Tab borderTopWidth="0.25">
          <Trans>Email Guidance</Trans>
        </Tab>
        <Tab borderTopWidth="0.25">
          <Trans>Additional Findings</Trans>
        </Tab>
      </TabList>
      <TabPanels>
        <TabPanel>
          {hasRcodeError ? (
            rcodeError
          ) : !webResults ? (
            noScanData
          ) : hasNoIpAddresses ? (
            noIpAddressData
          ) : (
            <WebGuidance webResults={webResults} status={status} timestamp={webTimestamp} />
          )}
        </TabPanel>
        <TabPanel>
          {hasRcodeError ? (
            rcodeError
          ) : hasNoDnsScans ? (
            noScanData
          ) : (
            <EmailGuidance dnsResults={dnsResults} status={status}>
              <DmarcPhaseStepper dmarcPhase={dmarcPhase} />
            </EmailGuidance>
          )}
        </TabPanel>
        <TabPanel>
          <AdditionalFindingsList domain={domain} />
        </TabPanel>
      </TabPanels>
    </Tabs>
  )

  return (
    <Flex flexDirection="column" width="100%">
      <Flex flexDirection={{ base: 'column', md: 'row' }} alignItems="center" mb="4">
        <IconButton
          icon={<ArrowLeftIcon />}
          onClick={() => navigate(`${from}${searchParams}`)}
          color="gray.900"
          fontSize="2xl"
          aria-label="back"
          mr="0.5rem"
        />
        <Flex alignItems="center" mr="auto">
          <Heading textAlign={{ base: 'center', md: 'left' }}>{domainName.toUpperCase()}</Heading>
          {isInternetServing && (
            <Tooltip
              label={t`Answered an HTTP request on port 80 or 443, with any status code, in the imported internet-facing scan. This is not a live Tracker check.`}
              fontSize="md"
              placement="top"
            >
              <Badge ml="2" colorScheme="orange" variant="subtle" alignSelf="center" fontSize="md">
                <Trans>Internet-Serving</Trans>
              </Badge>
            </Tooltip>
          )}
        </Flex>
        {webScanPending && (
          <Badge color="info" alignSelf="center" fontSize="md">
            <Trans>Scan Pending</Trans>
          </Badge>
        )}

        {wildcardSibling && (
          <Badge ml="2" colorScheme={wildcardEntry ? 'red' : 'blue'} variant="subtle" alignSelf="center">
            {wildcardEntry ? <Trans>Wildcard Entry</Trans> : <Trans>Wildcard Sibling</Trans>}
          </Badge>
        )}

        {isLoggedIn() && (
          <IconButton
            onClick={async () => {
              await favouriteDomain({ variables: { domainId } })
            }}
            variant="primary"
            aria-label={`favourite ${domainName}`}
            icon={<StarIcon />}
            ml="2"
          />
        )}
        {isLoggedIn() && isEmailValidated() && <ScanDomainButton domainUrl={domainName} ml="2" />}
        {hasDMARCReport && (
          <Button
            ml="2"
            variant="primary"
            as={RouteLink}
            to={`/domains/${domainName}/dmarc-report/LAST30DAYS/${new Date().getFullYear()}`}
          >
            <Text whiteSpace="noWrap">
              <Trans>DMARC Report</Trans>
            </Text>
          </Button>
        )}
      </Flex>
      <Flex maxW="auto" mb="2" px="2" py="1">
        <Text fontWeight="bold" mr="2">
          <Trans>Organization(s):</Trans>
        </Text>
        {organizations.edges.map(({ node }, idx) => {
          return (
            <React.Fragment key={idx}>
              <Link as={RouteLink} to={`/organizations/${node.slug}`}>
                {node.name} ({node.acronym})
              </Link>
              {idx !== organizations.edges.length - 1 && <Text mr="1">,</Text>}
            </React.Fragment>
          )
        })}
      </Flex>
      {guidanceResults}
    </Flex>
  )
}

export default GuidancePage
