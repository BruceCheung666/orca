import { THIRD_PARTY_CODEX } from '../../../../../../../shared/agent-accounts/codex/codex-profiles'
import { structuredAgentLabel } from '@/lib/agent-session/launch/structured-agent-session-launch-label'
import type { SessionOptionDescriptor } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import {
  nativeChatModelPillLabel,
  nativeChatOptionValuesLabel,
  nativeChatOptionsPillTitle,
  selectedNativeChatChoice,
  nativeChatSessionChoiceLabel,
  nativeChatSessionChoiceShortLabel,
  type NativeChatSessionOptionSay
} from '../../../../../../../shared/native-chat/input/session-options/native-chat-session-option-labels'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import { sayNativeChatSessionOptionTranslated as say } from './native-chat-session-option-labels-text'
import type { NativeChatHarnessSwitchControl } from '../structured/use-native-chat-harness-switch'
import type { NativeChatComposerPickedSwitch } from './native-chat-harness-switcher-options'
import type { ProfilePicker } from './codex-profile-picker'

/** The pill's options label; space-joined without dots, skipping a CLI-default pending effort. */
function harnessSwitchOptionsLabel(
  pendingSwitch: NativeChatComposerPickedSwitch | null,
  liveOptionsLabel: string,
  say: NativeChatSessionOptionSay
): string {
  if (!pendingSwitch) {
    return liveOptionsLabel.replaceAll(' · ', ' ')
  }
  return pendingSwitch.effort && pendingSwitch.effort !== 'default'
    ? nativeChatSessionChoiceShortLabel(
        { value: pendingSwitch.effort, label: pendingSwitch.effort },
        say,
        'effort'
      )
    : ''
}

// Keep visible value text inside the accessible name for voice control (WCAG 2.5.3).
const pillAccessibleName = (title: string, value: string, t: Translate = translate): string =>
  value === title
    ? title
    : t('components.native-chat.composer.pillAccessibleName', '{{value0}} {{value1}}', {
        value0: title,
        value1: value
      })

/** Accessible name, tooltip and aria-description for the composer option trigger. */
function sessionOptionTriggerCopy(
  switching: boolean,
  modelLabel: string,
  optionsLabel: string,
  shownAgentLabel: string | null,
  knownModel: boolean,
  pendingSwitch: NativeChatComposerPickedSwitch | null,
  pendingSwitchHint: string | null,
  effortLabel: string | null,
  modelTitle: string,
  optionsTitle: string,
  t: Translate,
  say: NativeChatSessionOptionSay
) {
  const fallback = t('components.native-chat.composer.modelAndEffort', 'Model and effort')
  if (!switching) {
    const tooltipLabel = knownModel
      ? [modelLabel, effortLabel].filter(Boolean).join(' · ')
      : fallback
    const modelName = knownModel ? pillAccessibleName(modelTitle, tooltipLabel, t) : tooltipLabel
    return {
      accessibleName: optionsLabel
        ? `${modelName}, ${pillAccessibleName(optionsTitle, optionsLabel, t)}`
        : modelName,
      tooltipLabel,
      ariaDescription: undefined
    }
  }
  const eff = pendingSwitch?.effort
  const fullEffort = pendingSwitch
    ? eff
      ? eff === 'default'
        ? t('agentPicker.effortDefault', 'Default')
        : nativeChatSessionChoiceLabel({ value: eff, label: eff }, say, 'effort')
      : null
    : effortLabel
  const agentPart = shownAgentLabel && shownAgentLabel !== modelLabel ? shownAgentLabel : null
  const visible = optionsLabel ? `${modelLabel} ${optionsLabel}` : modelLabel
  return {
    accessibleName: agentPart ? `${visible}, ${agentPart}` : visible,
    tooltipLabel:
      pendingSwitch || knownModel
        ? [modelLabel, agentPart, fullEffort].filter(Boolean).join(' · ')
        : (shownAgentLabel ?? fallback),
    ariaDescription: [fullEffort, pendingSwitchHint].filter(Boolean).join('. ') || undefined
  }
}

export function sessionOptionPresentation(
  model: SessionOptionDescriptor,
  options: readonly SessionOptionDescriptor[],
  harnessSwitch: NativeChatHarnessSwitchControl | ProfilePicker | null | undefined,
  isProfile: boolean,
  t: Translate
) {
  const modelTitle = t('components.native-chat.composer.model', 'Model')
  const liveModelLabel = nativeChatModelPillLabel(model, say)
  const effort = options.find((option) => option.id === 'effort')
  const effortChoice =
    effort && effort.valueSource !== 'unknown' ? selectedNativeChatChoice(effort) : null
  const knownModel = model.valueSource !== 'unknown' && selectedNativeChatChoice(model)
  const pendingSwitch = harnessSwitch?.pendingSwitch ?? null
  const queuedSwitch = harnessSwitch?.queuedSwitch ?? null
  const targetSelection = harnessSwitch?.pickedTargetSelection
  const shownProfile = targetSelection
    ? targetSelection.codexProfileId
    : harnessSwitch?.activeCodexProfileId
  const shownAgent =
    shownProfile || (!targetSelection && isProfile)
      ? THIRD_PARTY_CODEX
      : (harnessSwitch?.selectedAgent ?? null)
  const shownAgentLabel = shownAgent ? structuredAgentLabel(shownAgent) : null
  const modelLabel =
    harnessSwitch?.targetModelLabel ??
    targetSelection?.options?.model ??
    (pendingSwitch ? (pendingSwitch.model ?? shownAgentLabel ?? liveModelLabel) : liveModelLabel)
  const liveOptionsLabel = nativeChatOptionValuesLabel(options, say)
  const optionsLabel = harnessSwitch
    ? harnessSwitchOptionsLabel(pendingSwitch, liveOptionsLabel, say)
    : liveOptionsLabel
  const effortLabel = effortChoice
    ? nativeChatSessionChoiceLabel(effortChoice, say, 'effort')
    : null
  const pendingSwitchHint = harnessSwitch?.hidePendingSwitchNotice
    ? null
    : pendingSwitch
      ? t(
          'components.native-chat.harnessSwitch.pendingNextTurn',
          'Switches to {{agent}} for your next message',
          { agent: shownAgentLabel ?? structuredAgentLabel(pendingSwitch.agent) }
        )
      : queuedSwitch
        ? t(
            'components.native-chat.harnessSwitch.queuedMessageSwitchesTo',
            'Queued message switches to {{agent}}',
            { agent: structuredAgentLabel(queuedSwitch.agent) }
          )
        : null
  const {
    accessibleName,
    tooltipLabel: baseTooltipLabel,
    ariaDescription
  } = sessionOptionTriggerCopy(
    Boolean(harnessSwitch),
    modelLabel,
    optionsLabel,
    shownAgentLabel,
    Boolean(knownModel),
    pendingSwitch,
    pendingSwitchHint,
    effortLabel,
    modelTitle,
    nativeChatOptionsPillTitle(options, say),
    t,
    say
  )
  return {
    shownProfile,
    shownAgent,
    pendingSwitch,
    modelLabel,
    optionsLabel,
    pendingSwitchHint,
    accessibleName,
    baseTooltipLabel,
    ariaDescription
  }
}
