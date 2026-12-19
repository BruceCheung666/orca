import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import {
  THIRD_PARTY_CODEX,
  type CodexProfilesSettings
} from '../../../../../shared/agent-accounts/codex/codex-profiles'
import { nativeChatPreferenceFor } from '../../../../../shared/agent-launch/choices/structured-native-chat-launch-route'
import {
  type NewTabAgentMenuRow,
  type NewTabAgentMenuSettings,
  agentMenuRowReady,
  buildNewTabAgentMenuRows
} from '../../../../../shared/agent-launch/picker/agent-launch-picker-rows'
import type { UseDetectedAgentsResult } from '@/lib/agent-session/launch/inventory/useDetectedAgents'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import type { ProspectiveWorkspace } from '@/lib/agent-session/launch/routing/agent-launch-route-input'
import type { AgentPickerDefaultSettings } from '../../../../../shared/agent-launch/picker/agent-launch-picker-defaults'

export type NewTabAgentMenuModel =
  | { state: 'loading'; placeholderCount: number }
  | {
      state: 'settled'
      codexProfiles?: GlobalSettings['codexProfiles']
      codexProfileRow?: NewTabAgentMenuRow
      rows: ReturnType<typeof buildNewTabAgentMenuRows>
      detection: UseDetectedAgentsResult
      /** The default these rows were ordered by, so the new-agent badge marks the same agent. */
      defaultTuiAgent?: GlobalSettings['defaultTuiAgent']
      terminalPending?: boolean
      pickerContext?: {
        launchCwd?: string | null
        workspace: ProspectiveWorkspace
        executionHostId: string
        pairingRevision?: number
        runtimeId?: string | null
        settings: AgentPickerDefaultSettings | null
        key: string
      }
    }

type MenuSettings = (NewTabAgentMenuSettings & CodexProfilesSettings) | null | undefined

export function menuDetectionScope(settings: MenuSettings) {
  return settings?.codexProfilesEnabled !== false &&
    settings?.codexProfiles?.length &&
    settings.disabledTuiAgents?.includes('codex')
    ? 'all'
    : 'enabled'
}

export function codexProfileMenuSource(
  settings: MenuSettings,
  inventory: Omit<Parameters<typeof buildNewTabAgentMenuRows>[0], 'settings' | 'chatAgents'>,
  executionHostId?: NewTabAgentMenuRow['executionHostId']
) {
  if (
    settings?.codexProfilesEnabled === false ||
    !settings?.codexProfiles?.length ||
    inventory.hostChatAnswer('codex') === 'wsl'
  ) {
    return {}
  }
  const codex =
    nativeChatPreferenceFor(settings, THIRD_PARTY_CODEX) ||
    (!inventory.detectedOnHost?.includes('codex') && inventory.chatProgram('codex') === 'available')
  const row = buildNewTabAgentMenuRows({
    ...inventory,
    settings: { nativeChatProviders: { codex } },
    detectedOnHost: inventory.detectedOnHost?.filter((agent) => agent === 'codex') ?? null,
    chatAgents: ['codex']
  }).find(agentMenuRowReady)
  return row
    ? { codexProfiles: settings.codexProfiles, codexProfileRow: { ...row, executionHostId } }
    : {}
}

/** A launch whose workspace may not exist yet, or that starts in a directory of its own. */
export type AgentMenuRowsTarget = {
  workspace: ProspectiveWorkspace
  /** Only a terminal can start here, so chat rows say so instead of dropping the directory. */
  launchCwd?: string | null
}

/** Compare selected launch references before deriving source, profile or catalog views. */
export function sameAgentLaunchPickerModel(a: NewTabAgentMenuModel, b: NewTabAgentMenuModel) {
  if (a === b) {
    return true
  }
  if (a.state !== 'settled' || b.state !== 'settled') {
    return (
      a.state === 'loading' && b.state === 'loading' && a.placeholderCount === b.placeholderCount
    )
  }
  const x = a.pickerContext
  const y = b.pickerContext
  const same = (x: readonly unknown[], y: readonly unknown[]) =>
    x.length === y.length && x.every((value, index) => value === y[index])
  return same(
    [
      a.defaultTuiAgent,
      a.codexProfiles,
      a.codexProfileRow?.kind,
      a.codexProfileRow?.executionHostId,
      a.codexProfileRow?.kind === 'cli' && a.codexProfileRow.chat,
      a.terminalPending,
      x?.key,
      x?.launchCwd,
      x?.executionHostId,
      x?.pairingRevision,
      x?.runtimeId,
      x?.workspace.kind,
      x?.workspace.repoId,
      x?.workspace.worktreeId,
      x?.workspace.executionHostId,
      x?.workspace.executionContext,
      x?.workspace.runtimeEnvironmentId,
      x?.settings?.agentDefaultArgs,
      x?.settings?.agentLaunchChoices,
      x?.settings?.agentPermissionDefault,
      x?.settings?.agentPermissionOverrides,
      x?.settings?.nativeChatSessionOptions,
      x?.settings?.nativeChatPermissionMode,
      a.detection.detectionFailed,
      a.detection.needsServerUpdate,
      a.detection.hostUnavailableReason,
      a.detection.hostChecking,
      ...(a.detection.detectedIds ?? []),
      ...a.rows.flatMap((row) => [
        row.agent,
        row.kind,
        row.executionHostId,
        'reason' in row ? row.reason : undefined,
        'setup' in row ? row.setup : undefined
      ])
    ],
    [
      b.defaultTuiAgent,
      b.codexProfiles,
      b.codexProfileRow?.kind,
      b.codexProfileRow?.executionHostId,
      b.codexProfileRow?.kind === 'cli' && b.codexProfileRow.chat,
      b.terminalPending,
      y?.key,
      y?.launchCwd,
      y?.executionHostId,
      y?.pairingRevision,
      y?.runtimeId,
      y?.workspace.kind,
      y?.workspace.repoId,
      y?.workspace.worktreeId,
      y?.workspace.executionHostId,
      y?.workspace.executionContext,
      y?.workspace.runtimeEnvironmentId,
      y?.settings?.agentDefaultArgs,
      y?.settings?.agentLaunchChoices,
      y?.settings?.agentPermissionDefault,
      y?.settings?.agentPermissionOverrides,
      y?.settings?.nativeChatSessionOptions,
      y?.settings?.nativeChatPermissionMode,
      b.detection.detectionFailed,
      b.detection.needsServerUpdate,
      b.detection.hostUnavailableReason,
      b.detection.hostChecking,
      ...(b.detection.detectedIds ?? []),
      ...b.rows.flatMap((row) => [
        row.agent,
        row.kind,
        row.executionHostId,
        'reason' in row ? row.reason : undefined,
        'setup' in row ? row.setup : undefined
      ])
    ]
  )
}

/** Why a terminal choice waits: its host has not finished connecting. */
export function terminalPendingLabel(t: Translate = translate): string {
  return t('auto.components.NewWorkspaceComposerCard.connectingHost', 'Connecting…')
}

/** A chat uses host admission; only a terminal needs the host's shell before it can start. */
export function terminalPendingReason(
  terminalPending: boolean | undefined,
  row: NewTabAgentMenuRow | undefined,
  t?: Translate
): string | undefined {
  return terminalPending && (row?.kind === 'cli' || row?.kind === 'terminal')
    ? terminalPendingLabel(t)
    : undefined
}
