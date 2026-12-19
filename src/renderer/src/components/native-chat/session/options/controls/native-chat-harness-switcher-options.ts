import { THIRD_PARTY_CODEX } from '../../../../../../../shared/agent-accounts/codex/codex-profiles'
import { agentTargetKey } from '../../../../../../../shared/agent-session/lifecycle/provider-switch/agent-session-target'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'
import { isTuiAgent } from '../../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { AgentDedicatedChoices } from '../../../../../../../shared/agent-launch/choices/agent-launch-choices'
import {
  agentPickerEntryKey,
  type AgentPickerDraft,
  type AgentPickerEntry
} from '../../../../../../../shared/agent-launch/picker/agent-launch-picker'
import type { AgentSessionModelOption } from '../../../../../../../shared/agent-session/options/model-catalog/agent-session-model-option'
import {
  independentAgentModelCatalog,
  usesModelSpecificAcpEfforts
} from '../../../../../../../shared/agent-session/options/model-catalog/agent-model-catalog-ownership'
import type { StructuredAgentId } from '../../../../../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle'
import type { StructuredAgentSessionTargetSelection } from '../../../../../../../shared/agent-session/requests/structured-agent-session-send-mutation'
import type {
  SessionOptionDescriptor,
  SessionOptionValue
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import { codexPickerOffersEffort } from './native-chat-harness-switcher-effort'

/** Composer-side summary of a picked target agent before the next send commits the switch. */
export type NativeChatComposerPickedSwitch = {
  agent: StructuredAgentId
  codexProfileId?: string
  model?: string
  effort?: string
  fastMode?: string
  serviceTier?: string
}

export function switchOptionsFromChoices(
  choices: AgentDedicatedChoices
): Record<string, string> | undefined {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries({ model: choices.model, ...choices.options })) {
    if (typeof value === 'string' && value.length > 0) {
      result[key] = value
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

export function switchModelLabel(
  entry: AgentPickerEntry,
  choices: AgentDedicatedChoices
): string | undefined {
  if (typeof choices.model !== 'string' || !entry.catalog || !('models' in entry.catalog)) {
    return undefined
  }
  return entry.catalog.models.find((item) => item.id === choices.model)?.label
}

// What a pick carries; other live rows (permission, mode) keep their own controls.
const PICKED_IDS = new Set(['model', 'effort', 'fastMode', 'serviceTier'])

const descriptorValue = (row: SessionOptionDescriptor): string | undefined =>
  row.kind.type === 'boolean'
    ? String(row.kind.currentValue)
    : (row.fallbackModel ?? row.kind.currentValue)

/** The dropdown's value: the pick of another agent, else the running session's own setup. */
export function harnessSwitcherValue(
  picked: StructuredAgentSessionTargetSelection | undefined,
  activeAgent: string,
  live: readonly SessionOptionDescriptor[]
): AgentPickerDraft | undefined {
  const { model, ...options } = picked
    ? (picked.options ?? {})
    : Object.fromEntries(
        live.flatMap((row) => {
          const value = descriptorValue(row)
          return value && PICKED_IDS.has(row.id) && row.valueSource !== 'unknown'
            ? [[row.id, value]]
            : []
        })
      )
  const agent = picked?.agent ?? activeAgent
  if (!isTuiAgent(agent)) {
    return undefined
  }
  return { agent, surface: 'chat', choices: { ...(model ? { model } : {}), options } }
}

/** Apply the running agent's picks model first so its levels apply to it. */
export function liveHarnessPick(
  picked: Record<string, string> | undefined,
  live: readonly SessionOptionDescriptor[],
  entry: AgentPickerEntry | undefined,
  modelPicked = false
): [SessionOptionDescriptor, SessionOptionValue][] {
  return Object.entries(picked ?? {})
    .filter(([id]) => PICKED_IDS.has(id))
    .sort(([a], [b]) => Number(b === 'model') - Number(a === 'model'))
    .flatMap(([id, value]) => {
      const row = live.find((candidate) => candidate.id === id)
      // Why: a picked model passes even when shown; the popover's set writes it only if default or unknown.
      const repick = modelPicked && id === 'model'
      if (!row || row.action || (descriptorValue(row) === value && !repick)) {
        return []
      }
      if (!row.settable && !codexPickerOffersEffort(entry, live, picked, row)) {
        return []
      }
      return [[row, row.kind.type === 'boolean' ? value === 'true' : value]]
    })
}

function mergeLiveActiveCatalog(
  entry: AgentPickerEntry,
  liveModel?: SessionOptionDescriptor,
  liveOptions?: readonly SessionOptionDescriptor[]
): AgentPickerEntry {
  if (liveModel?.kind.type !== 'select' || liveModel.kind.choices.length === 0) {
    return entry
  }
  const hasCatalog = entry.catalog.origin !== 'unknown'
  if (hasCatalog && independentAgentModelCatalog(entry.agent)) {
    return entry
  }
  const toChoice = ({ value, label, description }: (typeof liveModel.kind.choices)[number]) => ({
    value,
    label,
    ...(description ? { description } : {})
  })
  const liveEffortOption = liveOptions?.find((row) => row.id === 'effort')
  const liveFastOption = liveOptions?.find((row) => row.id === 'fastMode')
  const liveServiceTierOption = liveOptions?.find((row) => row.id === 'serviceTier')
  const liveEfforts =
    liveEffortOption?.kind.type === 'select' ? liveEffortOption.kind.choices.map(toChoice) : []
  const defaultEffort =
    liveEffortOption?.kind.type === 'select' && liveEffortOption.valueSource !== 'unknown'
      ? liveEffortOption.kind.currentValue
      : undefined
  const supportsFastMode = liveFastOption?.kind.type === 'boolean' ? true : undefined
  const defaultFastMode =
    liveFastOption?.kind.type === 'boolean' && liveFastOption.valueSource !== 'unknown'
      ? liveFastOption.kind.currentValue
      : undefined
  const serviceTiers =
    liveServiceTierOption?.kind.type === 'select'
      ? liveServiceTierOption.kind.choices
          .filter((choice) => choice.value !== 'default')
          .map(toChoice)
      : []
  const currentValue = liveModel.fallbackModel ?? liveModel.kind.currentValue
  const buildLiveOption = (
    choice: (typeof liveModel.kind.choices)[number]
  ): AgentSessionModelOption => {
    const isCurrent = choice.value === currentValue
    return {
      id: choice.value,
      label: choice.label,
      ...(choice.description ? { description: choice.description } : {}),
      isDefault: !hasCatalog && isCurrent,
      ...(isCurrent && defaultEffort ? { defaultEffort } : {}),
      efforts: isCurrent ? liveEfforts : [],
      ...(!isCurrent && usesModelSpecificAcpEfforts(entry.agent)
        ? { effortsKnown: false as const }
        : {}),
      ...(isCurrent && supportsFastMode ? { supportsFastMode } : {}),
      ...(isCurrent && defaultFastMode !== undefined ? { defaultFastMode } : {}),
      ...(isCurrent && serviceTiers.length > 0 ? { serviceTiers } : {})
    }
  }
  if (entry.catalog.origin !== 'unknown') {
    const existingIds = new Set(entry.catalog.models.map((row) => row.id))
    const extras = liveModel.kind.choices
      .filter((choice) => choice.value.length > 0 && !existingIds.has(choice.value))
      .map(buildLiveOption)
    return extras.length === 0
      ? entry
      : { ...entry, catalog: { ...entry.catalog, models: [...entry.catalog.models, ...extras] } }
  }
  return {
    ...entry,
    catalog: {
      origin: 'live-session',
      fetchedAt: 0,
      models: liveModel.kind.choices.map(buildLiveOption)
    },
    catalogRead: 'settled'
  }
}

export function buildHarnessSwitcherChatEntries(
  entries: AgentPickerEntry[],
  activeAgent: string,
  selectedAgent: string,
  liveEffort?: string,
  liveModel?: SessionOptionDescriptor,
  liveOptions?: readonly SessionOptionDescriptor[],
  activeCodexProfileId?: string | null,
  activeProfile?: AgentPickerEntry
): AgentPickerEntry[] {
  const activeKey = agentTargetKey(activeAgent, activeCodexProfileId)
  const filtered = entries.filter(
    (entry) =>
      entry.surfaces.includes('chat') ||
      agentPickerEntryKey(entry) === activeKey ||
      agentPickerEntryKey(entry) === selectedAgent
  )
  const listed =
    isTuiAgent(activeAgent) && !filtered.some((entry) => agentPickerEntryKey(entry) === activeKey)
      ? [
          {
            agent: activeAgent,
            ...(activeCodexProfileId ? { codexProfileId: activeCodexProfileId } : {}),
            label: structuredAgentLabel(activeCodexProfileId ? THIRD_PARTY_CODEX : activeAgent),
            rows: [],
            surfaces: ['chat'],
            defaultSurface: 'chat',
            terminal: {},
            structured: {},
            catalog: { origin: 'unknown' },
            catalogRead: 'settled'
          } satisfies AgentPickerEntry,
          ...filtered
        ]
      : filtered
  // A Default level can't be set on a running session, so its level stands in as the default.
  return listed.map((entry) => {
    if (agentPickerEntryKey(entry) !== activeKey) {
      return entry
    }
    const merged =
      activeCodexProfileId && activeProfile
        ? {
            ...entry,
            ...activeProfile,
            label: entry.label,
            rows: entry.rows,
            codexProfileId: activeCodexProfileId
          }
        : mergeLiveActiveCatalog(
            // The running agent is in a chat, whatever the host's roster says of its chat.
            entry.surfaces.includes('chat')
              ? entry
              : { ...entry, surfaces: ['chat', ...entry.surfaces] },
            liveModel,
            liveOptions
          )
    return liveEffort
      ? {
          ...merged,
          structured: {
            ...merged.structured,
            options: { ...merged.structured.options, effort: liveEffort }
          }
        }
      : merged
  })
}
