import { useLingui } from '@lingui/react/macro'

/** Translated display labels for finding confidence levels and finding types. */
export function useFindingLabels() {
  const { t } = useLingui()

  const confidenceLabels = {
    suspected: t`Suspected`,
    probable: t`Probable`,
    confirmed: t`Confirmed`,
  }

  const findingTypeLabels = {
    'subdomain-takeover-cname': t`Dangling CNAME`,
    'subdomain-takeover-ns': t`Lame Delegation (Sitting Duck)`,
  }

  return { confidenceLabels, findingTypeLabels }
}
