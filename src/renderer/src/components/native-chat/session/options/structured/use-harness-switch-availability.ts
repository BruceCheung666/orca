import { useMemo } from 'react'
import { useStructuredAgentSessionHostCapabilityState } from '@/runtime/native-chat/host-capabilities/structured-agent-session-host-capability'
import { isAgentSessionProviderSwitchReleased } from '../../../../../../../shared/agent-session/lifecycle/provider-switch/agent-session-provider-switch-release'
import {
  AGENT_SESSION_SWITCH_PROVIDER_CAPABILITY,
  AGENT_SESSION_STAGED_TARGET_SELECTION_CAPABILITY,
  AGENT_SESSION_CODEX_PROFILE_SWITCH_CAPABILITY
} from '../../../../../../../shared/agent-session/capabilities/agent-session-runtime-capabilities'
import type { RuntimeClientTarget } from '../../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

export type NativeChatHarnessSwitchUnavailableReason = 'host-unsupported' | 'host-unreachable'

export type NativeChatHarnessSwitchUnavailable = {
  environmentId: string
  reason: NativeChatHarnessSwitchUnavailableReason
}

export function useHarnessSwitchAvailability(target: RuntimeClientTarget | null): {
  released: boolean
  supported: boolean
  stagedTargetSupported: boolean
  canSwitchCodexProfiles: boolean
  unavailable: NativeChatHarnessSwitchUnavailable | undefined
} {
  // Pass requireCurrentContact=true so closed remote chats read existing host status with 0 probes.
  const remoteCapability = useStructuredAgentSessionHostCapabilityState(
    target && target.kind !== 'local' ? target : null,
    AGENT_SESSION_SWITCH_PROVIDER_CAPABILITY,
    true
  )
  const released = isAgentSessionProviderSwitchReleased()
  const supported = target !== null && (target.kind === 'local' || remoteCapability === 'supported')
  const profileCapability = useStructuredAgentSessionHostCapabilityState(
    target?.kind === 'local' ? null : target,
    AGENT_SESSION_CODEX_PROFILE_SWITCH_CAPABILITY,
    true
  )
  const canSwitchCodexProfiles =
    supported && (target?.kind === 'local' || profileCapability === 'supported')
  const stagedTargetCapability = useStructuredAgentSessionHostCapabilityState(
    target?.kind === 'local' ? null : target,
    AGENT_SESSION_STAGED_TARGET_SELECTION_CAPABILITY,
    true
  )
  const stagedTargetSupported =
    supported && (target?.kind === 'local' || stagedTargetCapability === 'supported')
  const environmentId = target?.kind === 'environment' ? target.environmentId : null
  const unavailable = useMemo<NativeChatHarnessSwitchUnavailable | undefined>(() => {
    if (!released || environmentId === null || remoteCapability === 'supported') {
      return undefined
    }
    return {
      environmentId,
      reason: remoteCapability === 'unknown' ? 'host-unreachable' : 'host-unsupported'
    }
  }, [released, environmentId, remoteCapability])
  return { released, supported, unavailable, canSwitchCodexProfiles, stagedTargetSupported }
}
