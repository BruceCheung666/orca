import { THIRD_PARTY_CODEX } from '../../../../../../src/shared/agent-accounts/codex/codex-profiles'
import { codexProfileModelOptions } from '../../../../../../src/shared/agent-accounts/codex/codex-profile-models'
import { agentTargetKey } from '../../../../../../src/shared/agent-session/lifecycle/provider-switch/agent-session-target'
import {
  withCodexProfileChoices,
  type MobileNewTabAgentOption
} from '../../../agent-launch/mobile-new-tab-agent-options'
import { useCallback, useMemo } from 'react'
import { AGENT_SESSION_MODEL_EFFORT_DISCOVERY_CAPABILITY } from '../../../../../../src/shared/agent-session/capabilities/structured-agent-session-surface-capabilities'
import type {
  SessionOptionDescriptor,
  SessionOptionValue
} from '../../../../../../src/shared/native-chat/input/native-chat-session-options'
import { mobileTuiAgentLabel } from '../../../../agents/mobile-tui-agents'
import { useMobileTranslation } from '../../../../i18n/use-mobile-translation'
import {
  useHostTargetModelChoices,
  type HostModelChoices
} from '../../../../bots/use-bot-model-choices'
import type { RpcClient } from '../../../../transport/rpc/rpc-client-contract'
import { useMobileAgentLaunchQueries } from '../../../agent-launch/mobile-agent-launch-queries'
import { newTabAgentOptionsFrom } from '../../../agent-launch/mobile-new-tab-agent-loader'
import { isFloatingWorkspaceWorktreeId } from '../../../floating-workspace'
import type { MobileStructuredHarnessSwitch } from '../../agent-session/mobile-structured-agent-session-contract'
import { useMobileRegisteredAgentsState } from '../../agent-session/use-mobile-registered-agent'
import { buildTargetSessionOptions, buildTargetSwitchPatch } from './mobile-harness-switch-models'

export { buildTargetSessionOptions, buildTargetSwitchPatch }

export type MobileHarnessSwitchAgentOption = Omit<MobileNewTabAgentOption, 'agent'> & {
  agent: string
}
export function mobileHarnessSwitchRow(
  entry: MobileHarnessSwitchAgentOption,
  control: MobileStructuredHarnessSwitch
) {
  const { activeAgent, activeCodexProfileId, pendingSwitch } = control
  const key = agentTargetKey(entry.agent, entry.codexProfileId)
  const isCurrent =
    activeAgent !== null && key === agentTargetKey(activeAgent, activeCodexProfileId)
  const selected = pendingSwitch
    ? key === agentTargetKey(pendingSwitch.agent, pendingSwitch.codexProfileId)
    : isCurrent
  const pick = () => {
    if (selected) {
      return
    }
    if (isCurrent) {
      return control.cancelSwitch()
    }
    const model = entry.codexProfileModel
    return control.switchTo(
      entry.agent,
      model ? { model } : undefined,
      model,
      undefined,
      entry.agent === 'codex' ? (entry.codexProfileId ?? null) : undefined
    )
  }
  return { key, isCurrent, selected, pick }
}

export type MobileHarnessSwitchPickerContext = {
  client: RpcClient | null
  hostId: string
  worktreeId: string
  connected: boolean
  hostCapabilities?: readonly string[] | null
}
export type MobileHarnessSwitchPickerData = {
  agents: readonly MobileHarnessSwitchAgentOption[]
  inventoryFailed: boolean
  retryInventory: () => void
  targetDescriptors: SessionOptionDescriptor[]
  targetModelLabel?: string
  setTargetOption: (id: string, value: SessionOptionValue) => Promise<boolean>
}

export function harnessSwitchTargetWorktree(worktreeId: string): string | undefined {
  if (
    !worktreeId ||
    isFloatingWorkspaceWorktreeId(worktreeId) ||
    worktreeId.startsWith('shared:')
  ) {
    return undefined
  }
  return worktreeId.startsWith('id:') ? worktreeId : `id:${worktreeId}`
}

export function useMobileHarnessSwitchPicker(args: {
  harnessSwitch: MobileStructuredHarnessSwitch
  context: MobileHarnessSwitchPickerContext
  sheetOpen: boolean
}): MobileHarnessSwitchPickerData {
  const { harnessSwitch, context, sheetOpen } = args
  const t = useMobileTranslation()
  const modelRowLabel = t('chat.sessionOptionCopy.model', 'Model')
  const { client, hostId, worktreeId, connected, hostCapabilities } = context
  const {
    activeAgent,
    activeCodexProfileId,
    canSwitchCodexProfiles,
    pendingSwitch,
    unavailableReason
  } = harnessSwitch
  const canQuery = Boolean(activeAgent && client && connected && sheetOpen)
  const { detection, settings } = useMobileAgentLaunchQueries({
    hostId,
    client,
    worktreeId,
    hostCapabilities,
    enabled: canQuery,
    observeLoaded: sheetOpen
  })
  const registered = useMobileRegisteredAgentsState(client, canQuery)

  const agents = useMemo<MobileHarnessSwitchAgentOption[]>(() => {
    const rows: MobileHarnessSwitchAgentOption[] = []
    const seen = new Set<string>()
    const add = (option: MobileHarnessSwitchAgentOption, first = false) => {
      const key = agentTargetKey(option.agent, option.codexProfileId)
      if (!seen.has(key)) {
        seen.add(key)
        if (first) {
          rows.unshift(option)
        } else {
          rows.push(option)
        }
      }
    }
    if (registered.rows && detection.data?.kind === 'detected' && settings.data) {
      const chatAgents = new Set(registered.rows.map((r) => r.agent))
      const detected = detection.data.detectedAgents
      const options = newTabAgentOptionsFrom(settings.data.settings, detected)
      const choices =
        canSwitchCodexProfiles && !detection.data.repo?.connectionId
          ? withCodexProfileChoices(options, settings.data.settings, detected.includes('codex'))
          : options
      for (const opt of choices) {
        if (chatAgents.has(opt.agent)) {
          add(opt)
        }
      }
    }
    if (activeAgent) {
      add(
        {
          agent: activeAgent,
          codexProfileId: activeCodexProfileId ?? undefined,
          label: mobileTuiAgentLabel(activeCodexProfileId ? THIRD_PARTY_CODEX : activeAgent)
        },
        true
      )
    }
    if (pendingSwitch) {
      add({
        agent: pendingSwitch.agent,
        codexProfileId: pendingSwitch.codexProfileId ?? undefined,
        label: mobileTuiAgentLabel(
          pendingSwitch.codexProfileId ? THIRD_PARTY_CODEX : pendingSwitch.agent
        )
      })
    }
    return rows
  }, [
    activeAgent,
    activeCodexProfileId,
    canSwitchCodexProfiles,
    detection.data,
    registered.rows,
    pendingSwitch,
    settings.data
  ])

  const profileId = pendingSwitch?.codexProfileId
  const targetAgent =
    pendingSwitch && unavailableReason === null && !profileId ? pendingSwitch.agent : null
  const hostChoices = useHostTargetModelChoices(client, connected, {
    agent: targetAgent,
    worktree: harnessSwitchTargetWorktree(worktreeId),
    scopeKey: `${hostId}\n${worktreeId}\n${targetAgent ?? ''}`,
    pickedModel: pendingSwitch?.model,
    supportsEffortDiscovery:
      hostCapabilities?.includes(AGENT_SESSION_MODEL_EFFORT_DISCOVERY_CAPABILITY) === true
  })
  const host = useMemo<HostModelChoices | null>(() => {
    if (!profileId) {
      return hostChoices
    }
    const profile = agents.find((a) => a.codexProfileId === profileId)
    const model = profile?.codexProfileModel
    if (!profile || !model) {
      return null
    }
    return {
      catalog: {
        origin: 'probe',
        fetchedAt: 0,
        models: codexProfileModelOptions({ model, models: profile.codexProfileModels })
      },
      seed: { model }
    }
  }, [agents, hostChoices, profileId])
  const disabled = unavailableReason !== null || harnessSwitch.switching
  const { descriptors: targetDescriptors, modelLabel: targetModelLabel } = useMemo(
    () => buildTargetSessionOptions({ pendingSwitch, host, disabled, modelRowLabel }),
    [disabled, host, modelRowLabel, pendingSwitch]
  )
  const retryRegistered = registered.retry
  const retryInventory = useCallback(() => {
    void detection.refetch()
    void settings.refetch()
    retryRegistered()
  }, [detection, retryRegistered, settings])
  const setTargetOption = useCallback(
    async (id: string, value: SessionOptionValue) => {
      const p = buildTargetSwitchPatch({ harnessSwitch, host, descriptorId: id, value })
      const perm = harnessSwitch.pickedTargetSelection?.permissionMode
      return p
        ? harnessSwitch.switchTo(
            p.agent,
            p.options,
            p.modelLabel,
            perm,
            harnessSwitch.pendingSwitch?.codexProfileId
          )
        : false
    },
    [harnessSwitch, host]
  )
  const inventoryFailed =
    canQuery &&
    unavailableReason === null &&
    (detection.isError || settings.isError || registered.failed)
  return useMemo(
    () => ({
      agents,
      inventoryFailed,
      retryInventory,
      targetDescriptors,
      targetModelLabel,
      setTargetOption
    }),
    [agents, inventoryFailed, retryInventory, setTargetOption, targetDescriptors, targetModelLabel]
  )
}
