import { THIRD_PARTY_CODEX } from '../../../agent-accounts/codex/codex-profiles'
import type { AgentSessionAccountHome } from '../accounts/agent-session-account-home'
import type { StructuredAgentSessionTargetSelection } from '../../requests/structured-agent-session-send-mutation'

type SessionAgent = { provider: string; accountHome?: AgentSessionAccountHome }

export function sessionCodexProfileId(session: SessionAgent): string | undefined {
  const home = session.accountHome
  return session.provider === 'codex' && home && 'codexProfileId' in home
    ? home.codexProfileId
    : undefined
}

/** Only for comparing destinations. The host registry and native handles still use the real agent. */
export function agentTargetKey(agent: string, codexProfileId?: string | null): string {
  return agent === 'codex' && codexProfileId ? `codex:${codexProfileId}` : agent
}

export function agentTarget(
  agent: string,
  codexProfileId?: string | null
): StructuredAgentSessionTargetSelection {
  return agent === 'codex' && codexProfileId !== undefined ? { agent, codexProfileId } : { agent }
}

/** Strip composer-only labels and provenance before sending or queuing a draft. */
export function sendableTargetSelection(
  picked: StructuredAgentSessionTargetSelection
): StructuredAgentSessionTargetSelection {
  return {
    ...agentTarget(picked.agent, picked.codexProfileId),
    ...(picked.options ? { options: picked.options } : {}),
    ...(picked.permissionMode ? { permissionMode: picked.permissionMode } : {})
  }
}

export function selectedAgentKey(target: StructuredAgentSessionTargetSelection): string {
  return agentTargetKey(target.agent, target.codexProfileId)
}

export function displayedSessionAgent(session: SessionAgent): string {
  return sessionCodexProfileId(session) ? THIRD_PARTY_CODEX : session.provider
}

export function sessionAgentKey(session: SessionAgent): string {
  return agentTargetKey(session.provider, sessionCodexProfileId(session))
}

export function targetsSessionAgent(
  target: StructuredAgentSessionTargetSelection,
  session: SessionAgent
): boolean {
  return selectedAgentKey(target) === sessionAgentKey(session)
}
