import type { AgentSessionModelCatalogResult } from '../../../../../../../shared/agent-session/agent-session-model-catalog-wire'
import type { StructuredAgentSessionOptionState } from '../../../../../../../shared/agent-session/options/structured-agent-session-options'
import { agentSessionEffortLevels } from '../../../../../../../shared/agent-session/options/model-catalog/agent-session-effort-levels'
import { STANDARD_SERVICE_TIER } from '../../../../../../../shared/agent-session/options/reconciliation/structured-agent-session-effective-tier'

/** Keep saved preferences for a switch back, but only send choices the selected model allows. */
export function codexProfileOptionView<T extends StructuredAgentSessionOptionState>(
  view: T,
  catalog: AgentSessionModelCatalogResult | null | undefined
): T {
  if (!catalog || catalog.origin === 'unknown' || catalog.listingInProgress) {
    return view
  }
  const { model, effort, serviceTier, fastMode } = view.record.values
  const row = catalog.models.find((entry) => entry.id === model?.value)
  if (!row) {
    return view
  }
  const levels = agentSessionEffortLevels(row)
  const dropEffort = typeof effort?.value === 'string' && levels && !levels.has(effort.value)
  const standard =
    serviceTier &&
    serviceTier.value !== STANDARD_SERVICE_TIER &&
    row.serviceTiers &&
    !row.serviceTiers.some((tier) => tier.value === serviceTier.value)
  const fastOff = fastMode?.value === true && row.supportsFastMode === false
  if (!dropEffort && !standard && !fastOff) {
    return view
  }
  const values = { ...view.record.values }
  if (dropEffort) {
    delete values.effort
  }
  if (standard) {
    values.serviceTier = { ...serviceTier, value: STANDARD_SERVICE_TIER }
  }
  if (fastOff) {
    values.fastMode = { ...fastMode, value: false }
  }
  return { ...view, record: { ...view.record, values } }
}
