import { translate } from '@/i18n/i18n'
import { THIRD_PARTY_CODEX } from '../../../../../shared/agent-accounts/codex/codex-profiles'
import type { AgentType } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { getAgentCatalog } from '@/lib/agent-catalog/agent-catalog'

export function structuredAgentLabel(agent: AgentType): string {
  if (agent === THIRD_PARTY_CODEX) {
    return translate('settings.agents.codexProfiles.title', 'Third-party Codex')
  }
  return getAgentCatalog().find((entry) => entry.id === agent)?.label ?? agent
}
