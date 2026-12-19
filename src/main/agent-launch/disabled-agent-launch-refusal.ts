import { isCodexProfileId } from '../../shared/agent-accounts/codex/codex-profiles'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgentEnabled } from '../../shared/agent-launch/catalog/tui-agent-selection'
import { OrchestrationError } from '../runtime/orchestration/orchestration-error'

/** Refuses a new launch of an agent disabled in Settings → Agents, on any surface. */
export function assertTuiAgentLaunchEnabled(
  agent: TuiAgent,
  settings: { disabledTuiAgents?: Iterable<unknown> | null; codexProfilesEnabled?: boolean },
  codexProfileId?: unknown
): void {
  const enabled =
    agent === 'codex' && isCodexProfileId(codexProfileId)
      ? settings.codexProfilesEnabled !== false
      : isTuiAgentEnabled(agent, settings.disabledTuiAgents)
  if (!enabled) {
    throw new OrchestrationError(
      'agent_unconfigured',
      `Agent ${agent} is disabled. Choose an enabled agent.`
    )
  }
}
