import { THIRD_PARTY_CODEX } from '../../../../../../shared/agent-accounts/codex/codex-profiles'
import { getAgentSettingsRowId } from '../agent-settings-navigation'
import { translate } from '@/i18n/i18n'
import { translateSearchKeyword } from '../../search/settings-search-keywords'

export function getCodexProfilesSearchEntry() {
  return {
    targetSectionId: getAgentSettingsRowId(THIRD_PARTY_CODEX),
    title: translate('settings.agents.codexProfiles.title', 'Third-party Codex'),
    description: translate(
      'settings.agents.codexProfiles.description',
      'Add a Responses API provider, then choose it in a new or existing chat. Each profile uses its own Codex home.'
    ),
    keywords: [
      ...translateSearchKeyword('auto.lib.agent.catalog.760bc6883d', 'Codex'),
      ...translateSearchKeyword(
        'settings.agents.codexProfiles.directory',
        'Codex home on the execution host',
        { aliases: ['CODEX_HOME'] }
      ),
      ...translateSearchKeyword(
        'settings.agents.codexProfiles.key',
        'API key environment variable',
        { aliases: ['API key'] }
      ),
      ...translateSearchKeyword('settings.agents.codexProfiles.url', 'Provider base URL', {
        aliases: ['Responses API']
      })
    ]
  }
}
