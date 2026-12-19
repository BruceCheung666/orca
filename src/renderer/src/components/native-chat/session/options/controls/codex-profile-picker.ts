import type { AgentPickerEntry } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker'
import type { SessionOptionsSurface } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import type { NativeChatHarnessSwitchControl } from '../structured/use-native-chat-harness-switch'

type ProfileCatalog = NonNullable<SessionOptionsSurface['codexProfileCatalog']>

export type ProfilePicker = Omit<NativeChatHarnessSwitchControl, 'switchTo'> & {
  entries: AgentPickerEntry[]
  switchTo?: never
  profileModels: ReadonlySet<string>
  retired: boolean
}

export function codexProfilePicker(catalog: ProfileCatalog, current?: string): ProfilePicker {
  const profileModels = new Set(
    catalog.origin === 'unknown' ? [] : catalog.models.map((row) => row.id)
  )
  // A retired model stays in the pill. Only offer replacement models until one is picked.
  const retired = !!current && !profileModels.has(current)
  return {
    activeAgent: 'codex',
    selectedAgent: 'codex',
    pendingSwitch: null,
    switching: false,
    profileModels,
    retired,
    entries: [
      {
        agent: 'codex',
        label: 'Codex',
        rows: [{ kind: 'chat', agent: 'codex' }],
        surfaces: ['chat'],
        defaultSurface: 'chat',
        terminal: {},
        structured: {},
        arguments: null,
        coherentCatalog: true,
        catalogRead: 'settled',
        catalog:
          retired && catalog.origin !== 'unknown'
            ? {
                ...catalog,
                listingNamesConfiguredModel: false,
                models: catalog.models.map(({ id, label, isDefault }) => ({
                  id,
                  label,
                  isDefault,
                  efforts: []
                }))
              }
            : catalog
      }
    ]
  }
}
