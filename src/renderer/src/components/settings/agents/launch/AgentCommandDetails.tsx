import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../ui/tooltip'
import { AgentSessionSourceHomeInput } from '../../../agent/launch-settings/codex-session-source-home-control'
import { liftAgentPermissionArgs } from '../../../../../../shared/agent-launch/permissions/tui-agent-permission-lift'
import { AgentRowPermissionControl } from '../permissions/AgentRowPermissions'
import {
  AgentCommandOverrideInput,
  AgentDefaultArgsInput,
  AgentDefaultEnvInput
} from '../../../agent/launch-settings/AgentLaunchDefaultsEditor'
import { AgentPermissionMenu } from '../../../agent/launch-settings/AgentPermissionMenu'
import type { AgentCatalogRowProps } from './AgentCatalogRow'

export function AgentCommandSummary({
  cmdOverride,
  defaultCmd,
  launchArgs,
  argsOverride,
  environmentNames,
  envOverride,
  isEnabled,
  chatCommand
}: AgentCatalogRowProps & { chatCommand?: string }): React.JSX.Element {
  const envSummary = (environmentNames ?? Object.keys(envOverride)).join(' ')
  const command =
    chatCommand ?? [cmdOverride || defaultCmd, launchArgs ?? argsOverride].filter(Boolean).join(' ')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          data-agent-command=""
          onCopy={(event) => {
            event.preventDefault()
            event.clipboardData.setData('text/plain', command)
          }}
          className={cn(
            'mt-1 cursor-text truncate font-mono text-2xs text-muted-foreground',
            !isEnabled && 'opacity-45'
          )}
        >
          {!chatCommand && cmdOverride ? (
            <span className="mr-1.5 text-muted-foreground/60 line-through select-none">
              {defaultCmd}
            </span>
          ) : null}
          <span className="select-all">{command}</span>
          {envSummary && (
            <span className="ml-1.5 text-foreground/60 select-none">{envSummary}</span>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={26}
        wrap="normal"
        className="max-w-[min(20rem,calc(100vw-1rem))] whitespace-pre-wrap wrap-anywhere text-left"
      >
        {command}
      </TooltipContent>
    </Tooltip>
  )
}

export function AgentCommandDetails({
  agentId,
  label,
  defaultCmd,
  defaultArgs,
  defaultEnv,
  isDetected,
  cmdOverride,
  argsOverride,
  envOverride,
  onSaveOverride,
  onSaveArgs,
  onSaveEnv,
  sessionSourceHome,
  environmentEditor,
  launchChoiceEditor,
  permission,
  permissionChoice,
  chatRuntime,
  chatCommand,
  permissionRef
}: AgentCatalogRowProps & {
  chatCommand?: string
  permissionRef: React.RefObject<HTMLDivElement | null>
}): React.JSX.Element {
  const t = useTranslate()
  const chatCommandNote = chatCommand
    ? t(
        'settings.agents.chatCommandTerminalOnly',
        'Command only affects {{agent}} in the CLI. Chats start {{agent}} with {{command}}.',
        { agent: label, command: chatCommand }
      )
    : undefined
  return (
    <>
      {chatRuntime}
      {!launchChoiceEditor && permissionChoice && (
        <div ref={permissionRef}>
          <AgentPermissionMenu agentId={agentId} label={label} permission={permissionChoice} />
        </div>
      )}
      {permission && (
        <AgentRowPermissionControl
          label={label}
          permission={permission}
          controlRef={permissionRef}
        />
      )}
      {!isDetected && launchChoiceEditor?.(permissionRef)}
      {!isDetected && (
        <div>
          <AgentCommandOverrideInput
            key={cmdOverride ?? defaultCmd}
            defaultCmd={defaultCmd}
            cmdOverride={cmdOverride}
            onSaveOverride={onSaveOverride}
            note={chatCommandNote}
          />
          <p className="mt-2 text-2xs text-muted-foreground">
            {t(
              'settings.agents.undetectedCommandHint',
              'If {{agent}} isn’t on PATH, enter its full executable path on this host.',
              { agent: label }
            )}
          </p>
        </div>
      )}
      {isDetected && (
        <div>
          <AgentCommandOverrideInput
            key={cmdOverride ?? defaultCmd}
            defaultCmd={defaultCmd}
            cmdOverride={cmdOverride}
            onSaveOverride={onSaveOverride}
            disabled={chatCommand !== undefined}
            note={chatCommandNote}
          />
          <div className="mt-2">
            {launchChoiceEditor?.(permissionRef) ?? (
              <AgentDefaultArgsInput
                key={agentId}
                defaultArgs={defaultArgs}
                argsOverride={argsOverride}
                onSaveArgs={onSaveArgs}
                choiceChips={
                  permissionChoice?.flag && !permissionChoice.argsSetPermission
                    ? [
                        {
                          key: 'permissionMode',
                          label,
                          flag: permissionChoice.flag,
                          onRemove: (text) => {
                            const lifted = liftAgentPermissionArgs(agentId, text)
                            permissionChoice.onSelect('own')
                            return lifted.choice !== null ? lifted.args : text
                          }
                        }
                      ]
                    : undefined
                }
                note={
                  permissionChoice?.argsSetPermission
                    ? t(
                        'settings.agents.permissionArgsTerminalOnly',
                        'These arguments may set {{agent}} permissions, so Orca adds no CLI flag. Chats use Permissions above.',
                        { agent: label }
                      )
                    : undefined
                }
              />
            )}
          </div>
          {environmentEditor ?? (
            <div className="mt-2">
              <AgentDefaultEnvInput
                key={agentId}
                defaultEnv={defaultEnv}
                envOverride={envOverride}
                onSaveEnv={onSaveEnv}
              />
            </div>
          )}
          {sessionSourceHome && (
            <div className="mt-2">
              <AgentSessionSourceHomeInput
                key={`${agentId}:${sessionSourceHome.runtimeLabel}:${sessionSourceHome.value}`}
                runtimeLabel={sessionSourceHome.runtimeLabel}
                value={sessionSourceHome.value}
                onSave={sessionSourceHome.onSave}
              />
            </div>
          )}
          <p className="mt-2 text-2xs text-muted-foreground">
            {t(
              'auto.components.settings.AgentsPane.f9f127d664',
              'Customize the executable, launch arguments and environment.'
            )}
          </p>
        </div>
      )}
    </>
  )
}
