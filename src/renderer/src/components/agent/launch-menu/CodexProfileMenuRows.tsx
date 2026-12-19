import { translate } from '@/i18n/i18n'
import type { AgentPickerEntry } from '../../../../../shared/agent-launch/picker/agent-launch-picker'
import { agentPickerModels } from '../../../../../shared/agent-launch/picker/agent-launch-picker-catalog'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import {
  codexProfileModels,
  THIRD_PARTY_CODEX
} from '../../../../../shared/agent-accounts/codex/codex-profiles'
import {
  codexProfileModelOptions,
  enrichCodexProfileCatalog
} from '../../../../../shared/agent-accounts/codex/codex-profile-models'
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { listAgentMenuRows } from '../../../../../shared/agent-launch/picker/agent-launch-picker-listing'
import type { NewTabAgentMenuRow } from '../../../../../shared/agent-launch/picker/agent-launch-picker-rows'
import { otherSurfaceRow, rowId, rowLabel, rowTitle } from './agent-menu-row-presentation'
import { terminalPendingReason, type NewTabAgentMenuModel } from './new-tab-agent-menu-model'
import { TabAgentSurfaceChoiceRow } from './TabAgentSurfaceChoiceRow'

type ProfileRow = NewTabAgentMenuRow & {
  codexProfile: NonNullable<NewTabAgentMenuRow['codexProfile']>
}

export function codexProfileMenuRows(model?: NewTabAgentMenuModel, query = ''): ProfileRow[] {
  if (model?.state !== 'settled' || !model.codexProfiles?.length) {
    return []
  }
  const codex =
    model.codexProfileRow ??
    listAgentMenuRows(model.rows).find(
      (row) =>
        row.agent === 'codex' &&
        row.kind !== 'chat-unavailable' &&
        !(row.kind === 'chat' && row.setup)
    )
  if (!codex) {
    return []
  }
  const title = translate('settings.agents.codexProfiles.title', 'Third-party Codex')
  const tokens = query.trim().toLowerCase().split(/\s+/)
  return model.codexProfiles.flatMap((profile) => {
    const { id, name, modelCapabilities } = profile
    const models = codexProfileModels(profile)
    const match = models.find((entry) => {
      const label = [title, name, entry].join(' ').toLowerCase()
      return tokens.every((token) => label.includes(token))
    })
    return match
      ? [{ ...codex, codexProfile: { id, name, model: match, models, modelCapabilities } }]
      : []
  })
}

export function CodexProfileMenuRows({
  model,
  rows,
  disabled = false,
  runLaunch
}: {
  model: NewTabAgentMenuModel
  rows: NewTabAgentMenuRow[]
  disabled?: boolean
  runLaunch: (row: NewTabAgentMenuRow) => boolean | void | Promise<boolean>
}): React.JSX.Element | null {
  const t = useTranslate()
  if (model.state !== 'settled' || !rows.length) {
    return null
  }
  function launchRow(row: NewTabAgentMenuRow, label: string, content: React.ReactNode) {
    if (model.state !== 'settled') {
      return null
    }
    const other = otherSurfaceRow(row, model.detection.detectedIds)
    return other ? (
      <TabAgentSurfaceChoiceRow
        row={row}
        other={other}
        label={label}
        disabled={disabled}
        terminalPending={model.terminalPending}
        runLaunch={runLaunch}
      >
        {content}
      </TabAgentSurfaceChoiceRow>
    ) : (
      <DropdownMenuItem
        variant="launch"
        title={rowTitle(row, label, t)}
        disabled={disabled || !!terminalPendingReason(model.terminalPending, row)}
        onSelect={(event) => {
          if (runLaunch(row) === false) {
            event.preventDefault()
          }
        }}
      >
        {content}
      </DropdownMenuItem>
    )
  }
  return (
    <>
      {rows.map((row) => {
        const profile = row.codexProfile
        if (!profile) {
          return null
        }
        const label = rowLabel(row, t)
        const models = profile.models ?? []
        const choose = t('settings.agents.codexProfiles.choose', 'Choose a model for {{name}}', {
          name: profile.name
        })
        return (
          <div
            key={rowId(row)}
            className="flex items-stretch [&>[role=menuitem]:first-child]:min-w-0 [&>[role=menuitem]:first-child]:flex-1"
          >
            {launchRow(
              row,
              label,
              <>
                <AgentIcon agent={THIRD_PARTY_CODEX} size={14} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{label}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {profile.model}
                  </span>
                </span>
              </>
            )}
            {models.length > 1 ? (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger
                  variant="icon-row"
                  aria-label={choose}
                  title={choose}
                  disabled={disabled}
                />
                <DropdownMenuSubContent variant="picker" scrollable className="max-w-xs">
                  <DropdownMenuLabel>
                    <span className="block truncate">{label}</span>
                  </DropdownMenuLabel>
                  {models.map((modelId) => (
                    <div key={modelId}>
                      {launchRow(
                        { ...row, codexProfile: { ...profile, model: modelId } },
                        [label, modelId].join(' · '),
                        <span className="min-w-0 flex-1 truncate">{modelId}</span>
                      )}
                    </div>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : null}
          </div>
        )
      })}
    </>
  )
}

export function codexProfileEntry(
  entry: AgentPickerEntry | undefined,
  row: ProfileRow,
  detectedIds: readonly NewTabAgentMenuRow['agent'][] | null
): AgentPickerEntry {
  const profile = row.codexProfile
  const other = otherSurfaceRow(row, detectedIds)
  const rows = other ? [row, other] : [row]
  return {
    agent: 'codex',
    codexProfileId: profile.id,
    worktreeId: entry?.worktreeId,
    draftTarget: entry?.draftTarget,
    ownerKey: entry?.ownerKey,
    label: rowLabel(row),
    rows,
    defaultSurface: row.kind === 'chat' ? 'chat' : 'terminal',
    surfaces: rows.map((item) => (item.kind === 'chat' ? 'chat' : 'terminal')),
    terminal: { model: profile.model },
    structured: { model: profile.model },
    arguments: null,
    defaultsPending: false,
    structuredDefaultsPending: false,
    structuredDefaultsUnread: false,
    catalogRead: 'settled',
    coherentCatalog: true,
    catalog: enrichCodexProfileCatalog(
      {
        origin: 'probe',
        fetchedAt: !entry || entry.catalog.origin === 'unknown' ? 0 : entry.catalog.fetchedAt,
        listingNamesConfiguredModel: true,
        models: codexProfileModelOptions(profile)
      },
      entry ? agentPickerModels(entry, 'chat') : []
    )
  }
}
