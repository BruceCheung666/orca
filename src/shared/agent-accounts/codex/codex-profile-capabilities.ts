import { KNOWN_EFFORT_LEVELS } from '../../agent-session/options/view/effort-level-order'

export type CodexProfileModelCapabilities = {
  id: string
  efforts?: string[]
  defaultEffort?: string
  serviceTiers?: string[]
}

const effortIds = new Set([...KNOWN_EFFORT_LEVELS, 'persistent'])
const tierIds = new Set(['fast', 'priority', 'flex'])

function recognizedIds(
  items: readonly unknown[],
  allowed: ReadonlySet<string>,
  read: (row: Record<string, unknown>) => unknown
): string[] {
  const ids = new Set<string>()
  for (const item of items) {
    const value = item && typeof item === 'object' ? read(item as Record<string, unknown>) : item
    if (typeof value === 'string' && allowed.has(value)) {
      ids.add(value)
    }
  }
  return [...ids]
}

/** Keep only recognized option IDs from /models, never provider text or arbitrary response fields. */
export function codexProfileCapabilities(
  id: string,
  row: Record<string, unknown>
): CodexProfileModelCapabilities | undefined {
  const rawEfforts = row.supportedReasoningEfforts ?? row.supported_reasoning_efforts ?? row.efforts
  const rawDefault = row.defaultReasoningEffort ?? row.default_reasoning_effort ?? row.defaultEffort
  const rawTiers = row.serviceTiers ?? row.service_tiers
  const additional = row.additionalSpeedTiers ?? row.additional_speed_tiers
  const tiers = Array.isArray(rawTiers) && rawTiers.length ? rawTiers : (additional ?? rawTiers)
  const fast = row.supportsFastMode ?? row.supports_fast_mode
  const capabilities: CodexProfileModelCapabilities = { id }
  if (Array.isArray(rawEfforts)) {
    capabilities.efforts = recognizedIds(
      rawEfforts,
      effortIds,
      (item) => item.reasoningEffort ?? item.reasoning_effort ?? item.value
    )
  }
  if (
    typeof rawDefault === 'string' &&
    effortIds.has(rawDefault) &&
    (!capabilities.efforts || capabilities.efforts.includes(rawDefault))
  ) {
    capabilities.defaultEffort = rawDefault
  }
  if (Array.isArray(tiers)) {
    const ids = recognizedIds(tiers, tierIds, (item) => item.id ?? item.value)
    capabilities.serviceTiers = fast === false ? ids.filter((tier) => tier === 'flex') : ids
  } else if (typeof fast === 'boolean') {
    capabilities.serviceTiers = fast ? ['fast'] : []
  }
  return capabilities.efforts || capabilities.serviceTiers || capabilities.defaultEffort
    ? capabilities
    : undefined
}
