import React from 'react'
import { Badge, Box, Flex, Heading, Link, Text, Wrap, WrapItem } from '@chakra-ui/react'
import { useLingui } from '@lingui/react/macro'
import { Link as RouteLink } from 'react-router'
import { explainFinding, remediateFinding } from './findingExplainers'
import { useFindingLabels } from './useFindingLabels'
import { node, object, string } from 'prop-types'

const confidenceColours = { suspected: 'yellow', probable: 'orange', confirmed: 'red' }

const formatTimestamp = ({ timestamp, locale, placeholder }) => {
  if (!timestamp) return placeholder
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return placeholder
  return date.toLocaleString(`${locale}-CA`, { timeZoneName: 'short' })
}

function Fact({ label, children }) {
  return (
    <Box>
      <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" color="gray.600">
        {label}
      </Text>
      <Text>{children}</Text>
    </Box>
  )
}

Fact.propTypes = { label: string, children: node }

export function FindingCard({
  subject,
  source,
  findingType,
  confidence,
  reasonCode,
  firstSeen,
  lastSeen,
  evidence,
  attributes,
  domain,
}) {
  const { t, i18n } = useLingui()
  const { confidenceLabels, findingTypeLabels } = useFindingLabels()
  const timestampPlaceholder = t`Not available`

  const remediation = remediateFinding({ subject, findingType, evidence, attributes })

  return (
    <Box
      p="4"
      borderWidth="1px"
      borderLeftWidth="6px"
      borderLeftColor={`${confidenceColours[confidence] || 'gray'}.500`}
      borderRadius="md"
      bg="white"
      boxShadow="sm"
    >
      <Flex align="center" wrap="wrap" mb="2">
        <Heading as="h3" size="md" mr="auto" wordBreak="break-all">
          {findingTypeLabels[findingType] || findingType}
        </Heading>
        <Flex wrap="wrap" gap="2">
          <Badge variant="outline" colorScheme="gray" fontSize="sm">
            {source}
          </Badge>
          <Badge colorScheme={confidenceColours[confidence] || 'gray'} fontSize="sm">
            {confidenceLabels[confidence] || confidence}
          </Badge>
        </Flex>
      </Flex>
      {domain && (
        <Link
          as={RouteLink}
          to={`/domains/${domain}/additional-findings`}
          display="inline-block"
          mb="2"
          fontWeight="bold"
          color="blue.600"
          wordBreak="break-all"
        >
          {domain}
        </Link>
      )}
      <Box mb="3">{explainFinding({ subject, source, evidence, attributes })}</Box>
      <Wrap spacing="6">
        <WrapItem>
          <Fact label={t`Reason code`}>
            <Text as="span" fontFamily="mono" fontSize="sm" color="gray.600">
              {reasonCode}
            </Text>
          </Fact>
        </WrapItem>
        <WrapItem>
          <Fact label={t`First seen`}>
            {formatTimestamp({ timestamp: firstSeen, locale: i18n.locale, placeholder: timestampPlaceholder })}
          </Fact>
        </WrapItem>
        <WrapItem>
          <Fact label={t`Last seen`}>
            {formatTimestamp({ timestamp: lastSeen, locale: i18n.locale, placeholder: timestampPlaceholder })}
          </Fact>
        </WrapItem>
      </Wrap>
      {remediation && (
        <Box mt="3">
          <Text fontSize="xs" fontWeight="bold" textTransform="uppercase" color="gray.600">
            {t`Recommended action`}
          </Text>
          <Text>{remediation}</Text>
        </Box>
      )}
    </Box>
  )
}

FindingCard.propTypes = {
  subject: string,
  source: string,
  findingType: string,
  confidence: string,
  reasonCode: string,
  firstSeen: string,
  lastSeen: string,
  evidence: object,
  attributes: object,
  domain: string,
}
