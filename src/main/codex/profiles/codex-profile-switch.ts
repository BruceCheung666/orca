import {
  selectedCodexModel,
  type CodexProfilesSettings
} from '../../../shared/agent-accounts/codex/codex-profiles'
import {
  assertCodexProfileCurrent,
  codexProfileAccountHome,
  requireCodexProfile
} from './codex-profile-home'
import { codexProfileSecret } from './codex-profile-launch'

export function codexSwitchProfile(
  read: () => CodexProfilesSettings | undefined,
  id: string,
  model?: string
) {
  const settings = read()
  if (settings?.codexProfilesEnabled === false) {
    return null
  }
  try {
    const profile = requireCodexProfile(settings, id)
    return {
      name: profile.name,
      model: selectedCodexModel(profile, model),
      accountHome: codexProfileAccountHome(id),
      verify: async () => {
        await codexProfileSecret(profile)
        assertCodexProfileCurrent(profile, read()?.codexProfiles)
      }
    }
  } catch {
    return null
  }
}
