import type { AgentModelCatalogSuccess } from '../../../native-chat/agent-model-catalog/agent-model-catalog-entry'
import type { AgentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { boundCodexProfileId, requireCodexProfile } from '../../profiles/codex-profile-home'
import { codexProfileModelOptions } from '../../../../shared/agent-accounts/codex/codex-profile-models'
import {
  codexProfileModels,
  type CodexProfile
} from '../../../../shared/agent-accounts/codex/codex-profiles'

export function codexProfileCatalog(
  accountHome: AgentSessionAccountHome,
  resolveProfiles?: () => readonly CodexProfile[]
) {
  const profileId = boundCodexProfileId(accountHome)
  if (!profileId) {
    return undefined
  }
  const profile = requireCodexProfile({ codexProfiles: resolveProfiles?.() }, profileId)
  const { model, modelCapabilities } = profile
  const models = codexProfileModels(profile)
  return {
    identity: { profileId, model, models, modelCapabilities },
    inputStamp: JSON.stringify([profileId, models, modelCapabilities]),
    run: async (): Promise<AgentModelCatalogSuccess> => ({
      origin: 'probe',
      models: codexProfileModelOptions(profile),
      configured: { model },
      complete: true,
      accountKnown: true
    })
  }
}
