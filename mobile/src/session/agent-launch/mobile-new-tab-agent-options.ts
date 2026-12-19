import {
  codexProfileModels,
  isCodexProfileId,
  THIRD_PARTY_CODEX,
  validCodexModel
} from '../../../../src/shared/agent-accounts/codex/codex-profiles'
import { mobileTuiAgentLabel } from '../../agents/mobile-tui-agents'
import type { TuiAgent } from '../../../../src/shared/agent-launch/catalog/tui-agent'
import { listedAgentIds } from '../../../../src/shared/agent-launch/picker/agent-launch-picker-listing'
import { TUI_AGENT_DISPLAY_NAMES as MOBILE_TUI_AGENT_LABELS } from '../../../../src/shared/agent-launch/catalog/tui-agent-display-names'

export type MobileNewTabAgentSettings = {
  defaultTuiAgent?: TuiAgent | 'blank' | null
  disabledTuiAgents?: unknown
}

export type MobileNewTabAgentOption = {
  agent: TuiAgent
  label: string
  codexProfileId?: string
  codexProfileModel?: string
  codexProfileModels?: string[]
  /** The host can't run this agent as a chat. */
  cliOnly?: boolean
  /** This installation has no terminal launcher. */
  chatOnly?: boolean
  /** Whether a tap asks for a chat; absent leaves it to the host. */
  nativeChatDefault?: boolean
  /** CLI was picked, so the terminal opens as one even where this device shows chats. */
  terminalView?: boolean
}

export function withCodexProfileChoices(
  options: MobileNewTabAgentOption[],
  settings: unknown,
  codexDetected: boolean
): MobileNewTabAgentOption[] {
  if (
    !codexDetected ||
    !settings ||
    typeof settings !== 'object' ||
    !('codexProfileChoices' in settings) ||
    !Array.isArray(settings.codexProfileChoices)
  ) {
    return options
  }
  const profiles: MobileNewTabAgentOption[] = []
  const choices: unknown[] = settings.codexProfileChoices
  for (const choice of choices) {
    if (
      !choice ||
      typeof choice !== 'object' ||
      !('id' in choice) ||
      !isCodexProfileId(choice.id) ||
      !('name' in choice) ||
      typeof choice.name !== 'string' ||
      !choice.name.trim()
    ) {
      continue
    }
    const model = 'model' in choice && validCodexModel(choice.model) ? choice.model : undefined
    const models =
      'models' in choice && Array.isArray(choice.models)
        ? choice.models.filter(validCodexModel)
        : undefined
    profiles.push({
      agent: 'codex',
      codexProfileId: choice.id,
      ...(model
        ? { codexProfileModel: model, codexProfileModels: codexProfileModels({ model, models }) }
        : {}),
      label: `${mobileTuiAgentLabel(THIRD_PARTY_CODEX)} · ${choice.name}`
    })
  }
  const index = options.findIndex((option) => option.agent === 'codex')
  const insertAt = index === -1 ? options.length : index + 1
  return [...options.slice(0, insertAt), ...profiles, ...options.slice(insertAt)]
}

export function orderMobileNewTabAgents(
  defaultAgent: TuiAgent | 'blank' | null | undefined,
  detectedAgents: Iterable<unknown>,
  disabledAgents?: unknown
): TuiAgent[] {
  const enabledDetected = listedAgentIds({
    detected: detectedAgents,
    disabled: disabledAgents
  })

  if (defaultAgent && defaultAgent !== 'blank' && enabledDetected.includes(defaultAgent)) {
    return [defaultAgent, ...enabledDetected.filter((agent) => agent !== defaultAgent)]
  }
  return enabledDetected
}

export function buildMobileNewTabAgentOptions(
  settings: MobileNewTabAgentSettings | null | undefined,
  detectedAgentIds: Iterable<unknown> | null
): MobileNewTabAgentOption[] {
  if (!detectedAgentIds) {
    return []
  }
  return orderMobileNewTabAgents(
    settings?.defaultTuiAgent,
    detectedAgentIds,
    settings?.disabledTuiAgents
  ).map((agent) => ({
    agent,
    label: MOBILE_TUI_AGENT_LABELS[agent]
  }))
}
