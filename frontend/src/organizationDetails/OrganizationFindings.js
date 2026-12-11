import React, { useCallback, useState } from 'react'
import { Box, Flex, ListItem, Select, Text } from '@chakra-ui/react'
import { Trans, useLingui } from '@lingui/react/macro'
import { string } from 'prop-types'

import { PAGINATED_ORG_FINDINGS } from '../graphql/queries'
import { ListOf } from '../components/ListOf'
import { LoadingMessage } from '../components/LoadingMessage'
import { ErrorFallbackMessage } from '../components/ErrorFallbackMessage'
import { RelayPaginationControls } from '../components/RelayPaginationControls'
import { SearchBox } from '../components/SearchBox'
import { usePaginatedCollection } from '../utilities/usePaginatedCollection'
import { useDebouncedFunction } from '../utilities/useDebouncedFunction'
import { domainSearchTip } from '../domains/DomainsPage'
import { FindingCard } from '../guidance/FindingCard'
import { useFindingLabels } from '../guidance/useFindingLabels'

const CONFIDENCE_ENUM_VALUES = { suspected: 'SUSPECTED', probable: 'PROBABLE', confirmed: 'CONFIRMED' }

export function OrganizationFindings({ orgSlug }) {
  const { t } = useLingui()
  const { confidenceLabels, findingTypeLabels } = useFindingLabels()

  const [findingsPerPage, setFindingsPerPage] = useState(10)
  const [orderField, setOrderField] = useState('LAST_SEEN')
  const [orderDirection, setOrderDirection] = useState('DESC')
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [confidence, setConfidence] = useState('')
  const [findingType, setFindingType] = useState('')

  const memoizedSetDebouncedSearchTermCallback = useCallback(() => {
    setDebouncedSearchTerm(searchTerm)
  }, [searchTerm])
  useDebouncedFunction(memoizedSetDebouncedSearchTermCallback, 500)

  const filters = {
    ...(confidence ? { confidence: [CONFIDENCE_ENUM_VALUES[confidence]] } : {}),
    ...(findingType ? { findingTypes: [findingType] } : {}),
  }

  const {
    loading,
    isLoadingMore,
    error,
    nodes,
    totalCount,
    next,
    previous,
    resetToFirstPage,
    hasNextPage,
    hasPreviousPage,
  } = usePaginatedCollection({
    fetchForward: PAGINATED_ORG_FINDINGS,
    recordsPerPage: findingsPerPage,
    relayRoot: 'findOrganizationBySlug.findings',
    variables: {
      orgSlug,
      orderBy: { field: orderField, direction: orderDirection },
      search: debouncedSearchTerm,
      filters,
    },
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
    errorPolicy: 'all',
  })

  const orderByOptions = [
    { value: 'LAST_SEEN', text: t`Last seen` },
    { value: 'FIRST_SEEN', text: t`First seen` },
    { value: 'CONFIDENCE', text: t`Confidence` },
  ]

  let findingList
  if (nodes.length === 0 && loading) {
    findingList = (
      <LoadingMessage>
        <Trans>Findings</Trans>
      </LoadingMessage>
    )
  } else if (nodes.length === 0 && error) {
    findingList = <ErrorFallbackMessage error={error} />
  } else {
    findingList = (
      <ListOf
        elements={nodes}
        ifEmpty={() => (
          <Text fontWeight="bold" textAlign="center" fontSize="lg">
            <Trans>No findings for this organization.</Trans>
          </Text>
        )}
      >
        {(node) => (
          <ListItem key={node.id} mb="3">
            <FindingCard {...node} domain={node.domain?.domain} />
          </ListItem>
        )}
      </ListOf>
    )
  }

  return (
    <Box>
      <SearchBox
        selectedDisplayLimit={findingsPerPage}
        setSelectedDisplayLimit={setFindingsPerPage}
        hasNextPage={hasNextPage}
        hasPreviousPage={hasPreviousPage}
        next={next}
        previous={previous}
        isLoadingMore={isLoadingMore}
        orderDirection={orderDirection}
        setSearchTerm={setSearchTerm}
        setOrderField={setOrderField}
        setOrderDirection={setOrderDirection}
        resetToFirstPage={resetToFirstPage}
        orderByOptions={orderByOptions}
        placeholder={t`Search for a domain`}
        searchTip={domainSearchTip}
        totalRecords={totalCount}
      />

      <Flex align="center" wrap="wrap" gap="2" mb="4">
        <Text as="label" htmlFor="findings-confidence-filter" fontWeight="bold">
          <Trans>Confidence:</Trans>
        </Text>
        <Select
          id="findings-confidence-filter"
          w="auto"
          borderColor="black"
          value={confidence}
          onChange={(e) => {
            setConfidence(e.target.value)
            resetToFirstPage()
          }}
        >
          <option value="">{t`All confidence levels`}</option>
          {Object.entries(confidenceLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Text as="label" htmlFor="findings-type-filter" fontWeight="bold" ml={{ md: '4' }}>
          <Trans>Finding type:</Trans>
        </Text>
        <Select
          id="findings-type-filter"
          w="auto"
          borderColor="black"
          value={findingType}
          onChange={(e) => {
            setFindingType(e.target.value)
            resetToFirstPage()
          }}
        >
          <option value="">{t`All finding types`}</option>
          {Object.entries(findingTypeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Flex>

      {findingList}

      <RelayPaginationControls
        onlyPagination={false}
        selectedDisplayLimit={findingsPerPage}
        setSelectedDisplayLimit={setFindingsPerPage}
        displayLimitOptions={[5, 10, 20, 50, 100]}
        resetToFirstPage={resetToFirstPage}
        totalRecords={totalCount}
        hasNextPage={hasNextPage}
        hasPreviousPage={hasPreviousPage}
        next={next}
        previous={previous}
        isLoadingMore={isLoadingMore}
        mt="4"
      />
    </Box>
  )
}

OrganizationFindings.propTypes = { orgSlug: string.isRequired }
