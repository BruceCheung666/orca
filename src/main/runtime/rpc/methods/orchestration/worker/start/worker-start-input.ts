import type { RpcCallerScope } from '../../../../callers/rpc-caller-scope'
import type { OrcaRuntimeService } from '../../../../../orca-runtime'
import type { OrchestrationDb } from '../../../../../orchestration/db/orchestration-db'
import type {
  DispatchContextRow,
  RunRow,
  TaskRow
} from '../../../../../orchestration/db/orchestration-records'
import type { OrchestrationEntryCaller } from '../../../../../orchestration/addressing/orchestration-caller-identity'
import type { OrchestrationPartyIdentity as OrchestrationCallerIdentity } from '../../../../../../../shared/orchestration/mailbox/orchestration-party-identity'
import type { AgentLaunchModeReceipt as WorkerStartModeReceipt } from '../../../../../../../shared/agent-launch/contracts/agent-launch-intent'
import type { CoordinatorChatPermission } from './worker-chat-permission'
import type { WorkerStartMutation } from './worker-start-mutation'
import type { WorkerFollowUp } from '../follow-up/worker-follow-up-placement'
import { OrchestrationError } from '../../../../../orchestration/orchestration-error'
import type { z } from 'zod'
import type { WorkerStartParams } from '../../../../../../../shared/rpc-contract/orchestration/orchestration-worker-start-params'

export type WorkerStartInput = z.infer<typeof WorkerStartParams> & {
  /** Set internally when `model`/`effort` were defaulted from `--retry-of` or a follow-up, never supplied by callers. */
  inheritedLaunchPreferences?: boolean
  /** Set internally when `worktree` was defaulted from `--retry-of`, never supplied by callers. */
  inheritedWorktree?: boolean
  /** A retry or a follow-up stays bound even after the profile is renamed. */
  inheritedCodexProfileId?: string
  /** A paired server holds the ID. Never reroute its retry through a legacy start. */
  requiresRemoteCodexProfile?: true
}

export function legacyWorkerParams(params: WorkerStartInput): WorkerStartInput {
  if (params.codexProfile || params.inheritedCodexProfileId || params.requiresRemoteCodexProfile) {
    throw new OrchestrationError(
      'capability_unsupported',
      'This server cannot select Codex profiles.',
      { effectsApplied: false }
    )
  }
  return params
}

export type LocalWorkerStartRequest = {
  params: WorkerStartInput
  runtime: OrcaRuntimeService
  db: OrchestrationDb
  /** Called only once effect-free validation passes, so a refused start binds no new Run. */
  bindRun: () => RunRow
  taskDeps: string[] | undefined
  coordinator: OrchestrationCallerIdentity | null
  callerSession?: OrchestrationEntryCaller
  /** Who the call came from (`startingDispatchCreator`): whose work this worker is. */
  callerScope?: RpcCallerScope
  existingTask?: TaskRow
  orchestrationMutation?: WorkerStartMutation
  /** Settings-driven; the executing host still gets to refuse below. */
  mode: WorkerStartModeReceipt
  parentPermission: CoordinatorChatPermission | undefined
  /** Stamped on the Dispatch so the workers this one starts start as chats too. */
  chatLineage?: boolean
  /** Set when a worker starts its own helper; the helper reports to this Dispatch. */
  helperCreator?: DispatchContextRow
  followUp?: WorkerFollowUp
}
