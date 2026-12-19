import {
  agentTargetKey,
  selectedAgentKey
} from '../../../../../../../shared/agent-session/lifecycle/provider-switch/agent-session-target'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { forgetHostModelCatalogSnapshots } from '@/runtime/native-chat/model-catalogs/host-model-catalog-snapshots'
import { useAppStore } from '@/store/index'
import { isAgentCliUpdateAgent } from '../../../../../../../shared/agent-launch/installation/agent-cli-update'
import {
  AgentLaunchPickerDropdown,
  type AgentLaunchPickerDropdownPick
} from '../../../../agent/AgentLaunchPickerDropdown'
import { retryAgentPickerCatalog } from '../../../../agent/agent-launch-picker-acquisition'
import { useAgentPickerDraftScope } from '../../../../agent/agent-launch-picker-drafts'
import { agentLaunchSetupShownChoices } from '../../../../agent/agent-launch-setup-state'
import { agentPickerOpeningAgent } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker-listing'
import { isTuiAgent } from '../../../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  agentPickerEntryKey,
  codexChatPickDefaults,
  codexLiveSwitchDefaults,
  type AgentPickerEntry
} from '../../../../../../../shared/agent-launch/picker/agent-launch-picker'
import { agentPickerEffectiveChoices } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker-effective-choices'
import type {
  SessionOptionDescriptor,
  SessionOptionsCliUpdate,
  SessionOptionValue
} from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import {
  sessionOptionsCliUpdateFromView,
  useNativeChatCliUpdate
} from '../../../host-access/native-chat-cli-update'
import type { NativeChatHarnessSwitchControl } from '../structured/use-native-chat-harness-switch'
import { HarnessPendingSwitchNotice } from './HarnessPendingSwitchNotice'
import {
  NativeChatModelCliUpdatePrompt,
  resolveModelCliUpdatePrompt
} from './NativeChatModelCliUpdatePrompt'
import { useHarnessSwitcherEntries } from './use-harness-switcher-entries'
import type { ProfilePicker } from './codex-profile-picker'
import {
  buildHarnessSwitcherChatEntries,
  harnessSwitcherValue,
  liveHarnessPick,
  switchModelLabel,
  switchOptionsFromChoices
} from './native-chat-harness-switcher-options'
import { useHarnessSwitcherLockReason } from './use-harness-switcher-lock-reason'

export { resetClientAppVersionForTests } from './use-harness-switcher-lock-reason'

type Agent = AgentPickerEntry['agent']

type NativeChatHarnessSwitcherPopoverProps = {
  harnessSwitch: NativeChatHarnessSwitchControl | ProfilePicker
  activeProfile?: ProfilePicker | null
  model: SessionOptionDescriptor
  options: readonly SessionOptionDescriptor[]
  pendingIds: ReadonlySet<string>
  cliUpdate?: SessionOptionsCliUpdate
  onActiveCliUpdated?: () => void
  onSetOption: (descriptor: SessionOptionDescriptor, value: SessionOptionValue) => void
  onClose: () => void
  onNotePick: () => void
}

function HarnessSwitcherBody({
  entries,
  harnessSwitch,
  activeProfile,
  model,
  options,
  pendingIds,
  cliUpdate,
  onActiveCliUpdated,
  onSetOption,
  onClose,
  onNotePick,
  pane,
  onPaneChange,
  loadingAgents
}: NativeChatHarnessSwitcherPopoverProps & {
  entries: AgentPickerEntry[]
  loadingAgents?: number
  pane: { agent: Agent; key: string } | undefined
  onPaneChange: (pane: { agent: Agent; key: string }) => void
}): React.JSX.Element {
  const draftScope = useAgentPickerDraftScope()
  const { activeAgent, selectedAgent, pickedTargetSelection, unavailable, target } = harnessSwitch
  const activeKey = agentTargetKey(activeAgent, harnessSwitch.activeCodexProfileId)
  const selectedKey = pickedTargetSelection
    ? selectedAgentKey(pickedTargetSelection)
    : agentTargetKey(
        selectedAgent,
        selectedAgent === activeAgent ? harnessSwitch.activeCodexProfileId : null
      )
  const [searchQuery, setSearchQuery] = useState('')
  const lockReason = useHarnessSwitcherLockReason(unavailable)
  const agentDisabledReason = useMemo(
    () =>
      lockReason
        ? (entry: AgentPickerEntry) =>
            agentPickerEntryKey(entry) === activeKey ? null : lockReason
        : undefined,
    [activeKey, lockReason]
  )
  const live = useMemo(() => [model, ...options], [model, options])
  const retired = activeProfile?.retired ?? false
  const effort = options.find((row) => row.id === 'effort')
  const effortLevel =
    !retired && effort?.kind.type === 'select' && effort.valueSource !== 'unknown'
      ? effort.kind.currentValue
      : undefined
  const chatEntries = useMemo(
    () =>
      buildHarnessSwitcherChatEntries(
        entries,
        activeAgent,
        selectedKey,
        effortLevel,
        model,
        options,
        harnessSwitch.activeCodexProfileId,
        activeProfile?.entries[0]
      ),
    [
      entries,
      activeAgent,
      selectedKey,
      effortLevel,
      model,
      options,
      harnessSwitch.activeCodexProfileId,
      activeProfile
    ]
  )
  // The picker closes only once the pick it took is saved, so a refused one stays in view.
  const lastSwitch = useRef(Promise.resolve(true))
  const close = () => void lastSwitch.current.then((saved) => saved && onClose())
  const openingAgent = agentPickerOpeningAgent(
    chatEntries,
    isTuiAgent(selectedAgent) ? selectedAgent : null,
    isTuiAgent(activeAgent) ? activeAgent : undefined
  )
  const displayedEntry =
    chatEntries.find((entry) => agentPickerEntryKey(entry) === (pane?.key ?? selectedKey)) ??
    chatEntries.find((entry) => entry.agent === openingAgent)
  const displayedAgent = displayedEntry?.agent ?? activeAgent
  const displayedActive = displayedEntry && agentPickerEntryKey(displayedEntry) === activeKey
  useEffect(() => {
    if (target && isAgentCliUpdateAgent(displayedAgent)) {
      void useAppStore
        .getState()
        .checkAgentCliUpdatesOnOpen(target, { agents: [displayedAgent], refreshModelList: true })
    }
  }, [target, displayedAgent])
  const displayedOwnerKey = displayedEntry?.ownerKey
  const onDisplayedCliUpdated = useCallback(() => {
    if (displayedAgent === activeAgent) {
      onActiveCliUpdated?.()
    }
    if (target) {
      forgetHostModelCatalogSnapshots(target, [displayedAgent])
    }
    if (displayedOwnerKey) {
      retryAgentPickerCatalog(displayedOwnerKey, displayedAgent, true)
    }
  }, [activeAgent, displayedAgent, displayedOwnerKey, onActiveCliUpdated, target])
  const paneCliUpdateView = useNativeChatCliUpdate(
    target,
    harnessSwitch.switchTo ? displayedAgent : undefined,
    onDisplayedCliUpdated
  )
  const displayedCliUpdate = useMemo(() => {
    const resolved = sessionOptionsCliUpdateFromView(paneCliUpdateView)
    return displayedAgent === activeAgent ? (resolved ?? cliUpdate) : resolved
  }, [paneCliUpdateView, displayedAgent, activeAgent, cliUpdate])
  const listedModelIds = useMemo(() => {
    const ids = new Set<string>()
    if (displayedEntry && displayedEntry.catalog.origin !== 'unknown') {
      displayedEntry.catalog.models.forEach((row) => ids.add(row.id))
    }
    if (displayedActive && model.kind.type === 'select') {
      model.kind.choices.forEach((choice) => ids.add(choice.value))
    }
    return ids
  }, [displayedEntry, displayedActive, model])
  const promptMatch = useMemo(
    () => resolveModelCliUpdatePrompt(displayedCliUpdate, listedModelIds, searchQuery),
    [displayedCliUpdate, listedModelIds, searchQuery]
  )
  const profileModels = activeProfile?.profileModels
  const value = useMemo(
    () => harnessSwitcherValue(pickedTargetSelection, activeAgent, retired ? [] : live),
    [pickedTargetSelection, activeAgent, live, retired]
  )
  // Every pick goes on the draft the next send carries; the running agent's also applies now.
  // The surface (Enter, Use) is ignored: the composer only closes, it never opens anything.
  // A pick resolves as a chat, never as the agent's preferred Terminal setup.
  // A live write in flight holds further picks, rail ones too, which it would drop.
  const writing = live.some((row) => pendingIds.has(row.id))
  const locked = harnessSwitch.switching || (!harnessSwitch.switchTo && !model.settable)
  const pick: AgentLaunchPickerDropdownPick = (
    agent,
    draft,
    entry,
    _surface,
    _permissionPicked,
    modelPicked
  ) => {
    if (writing || locked) {
      return
    }
    onNotePick()
    const chat = draft && { ...draft, surface: 'chat' as const }
    if (agentTargetKey(agent, entry?.codexProfileId) !== activeKey) {
      if (!harnessSwitch.switchTo) {
        return
      }
      const shown = chat && entry ? agentLaunchSetupShownChoices(entry, chat) : chat?.choices
      const choices = entry?.codexProfileId
        ? { ...shown, model: shown?.model ?? entry.structured.model }
        : shown
      if (
        entry?.codexProfileId &&
        (entry.catalog.origin === 'unknown' ||
          !entry.catalog.models.some((model) => model.id === choices?.model))
      ) {
        return
      }
      const defaults =
        chat && entry
          ? codexChatPickDefaults(
              entry,
              choices?.model && !chat.delegated?.includes('model')
                ? { ...chat, choices: { ...chat.choices, model: choices.model } }
                : chat,
              { ignoreEffortDelegation: true }
            )
          : {}
      const shownOptions =
        chat &&
        entry?.agent === 'codex' &&
        choices?.options?.serviceTier !== undefined &&
        agentPickerEffectiveChoices(entry, chat).options?.serviceTier === undefined
          ? Object.fromEntries(
              Object.entries(choices.options).filter(([key]) => key !== 'serviceTier')
            )
          : choices?.options
      const picked = choices
        ? switchOptionsFromChoices({ ...choices, options: { ...defaults, ...shownOptions } })
        : undefined
      const label = entry && choices ? switchModelLabel(entry, choices) : undefined
      lastSwitch.current = harnessSwitch.switchTo(
        agent,
        picked,
        label,
        agent === 'codex' ? (entry?.codexProfileId ?? null) : undefined
      )
      return
    }
    const choices = chat && entry ? agentPickerEffectiveChoices(entry, chat) : chat?.choices
    const defaults = chat && entry ? codexLiveSwitchDefaults(entry, chat, model, live) : {}
    const picked = choices
      ? switchOptionsFromChoices({ ...choices, options: { ...defaults, ...choices.options } })
      : undefined
    // Applied once the pick is saved, so a refused one changes nothing.
    if (profileModels && (!model.settable || !picked?.model || !profileModels.has(picked.model))) {
      return
    }
    const writes = liveHarnessPick(picked, live, entry, modelPicked)
    if (!harnessSwitch.switchTo) {
      writes.forEach(([row, next]) => onSetOption(row, next))
      return
    }
    lastSwitch.current = harnessSwitch.switchTo(agent).then((saved) => {
      if (saved) {
        writes.forEach(([row, next]) => onSetOption(row, next))
      }
      return saved
    })
  }
  return (
    <AgentLaunchPickerDropdown
      entries={chatEntries}
      selectedKey={selectedKey}
      agent={isTuiAgent(selectedAgent) ? selectedAgent : null}
      keptAgent={isTuiAgent(activeAgent) ? activeAgent : undefined}
      value={value}
      draftScope={draftScope}
      disabled={locked}
      optionWriteInFlight={writing}
      selectAgentOnTab
      browseOnTab
      variant="switcher"
      inPopover
      effortDefault={false}
      agentDisabledReason={agentDisabledReason}
      loadingAgents={loadingAgents}
      onPaneChange={(agent, entry) => onPaneChange({ agent, key: agentPickerEntryKey(entry) })}
      onSearchQueryChange={setSearchQuery}
      suppressEmptySearch={promptMatch !== null}
      modelListHeader={
        displayedEntry?.codexProfileId &&
        displayedEntry.catalog.origin !== 'unknown' &&
        !searchQuery.trim() ? (
          <div
            className="truncate px-2 py-1 text-xs font-medium text-muted-foreground"
            title={displayedEntry.label}
          >
            {displayedEntry.label}
          </div>
        ) : displayedCliUpdate && promptMatch ? (
          <NativeChatModelCliUpdatePrompt
            match={promptMatch}
            cliUpdate={displayedCliUpdate}
            density="switcher"
          />
        ) : null
      }
      onPick={pick}
      onClose={close}
      footer={
        <>
          {harnessSwitch.switchTo ? (
            <HarnessPendingSwitchNotice
              harnessSwitch={harnessSwitch}
              onNotePick={onNotePick}
              profileLabel={
                pickedTargetSelection?.codexProfileId
                  ? chatEntries.find((entry) => agentPickerEntryKey(entry) === selectedKey)?.label
                  : undefined
              }
            />
          ) : null}
          {lockReason ? (
            <div
              role="status"
              className="shrink-0 border-t border-border px-2.5 py-1.5 text-xs text-muted-foreground"
            >
              {lockReason}
            </div>
          ) : null}
        </>
      }
    />
  )
}

function ObservedHarnessSwitcherBody(
  props: NativeChatHarnessSwitcherPopoverProps & {
    pane: { agent: Agent; key: string } | undefined
    onPaneChange: (pane: { agent: Agent; key: string }) => void
  }
): React.JSX.Element {
  const { entries, loadingAgents } = useHarnessSwitcherEntries(
    props.harnessSwitch,
    props.pane?.agent
  )
  return <HarnessSwitcherBody {...props} entries={entries} loadingAgents={loadingAgents} />
}

/** The launch picker as the composer's agent and model pick; mounted only while open. */
export function NativeChatHarnessSwitcherPopover(
  props: NativeChatHarnessSwitcherPopoverProps
): React.JSX.Element {
  const [pane, setPane] = useState<{ agent: Agent; key: string }>()
  const t = useTranslate()
  if (!props.harnessSwitch.switchTo && !props.harnessSwitch.profileModels.size) {
    return (
      <div role="status" className="p-3 text-sm text-muted-foreground">
        {t('agentPicker.catalogLoadFailed', 'Could not load {{agent}} models.', { agent: 'Codex' })}
      </div>
    )
  }
  return props.harnessSwitch.entries ? (
    <HarnessSwitcherBody
      {...props}
      entries={props.harnessSwitch.entries}
      pane={pane}
      onPaneChange={setPane}
    />
  ) : (
    <ObservedHarnessSwitcherBody {...props} pane={pane} onPaneChange={setPane} />
  )
}
