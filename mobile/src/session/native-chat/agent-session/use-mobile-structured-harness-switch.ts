import {
  agentTarget,
  agentTargetKey,
  selectedAgentKey,
  sendableTargetSelection
} from '../../../../../src/shared/agent-session/lifecycle/provider-switch/agent-session-target'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { recomputeOn } from '../../../hooks/recompute-on'
import type { AgentSessionTargetSelectionResult } from '../../../../../src/shared/agent-session/agent-session-wire'
import { isAgentSessionProviderSwitchReleased } from '../../../../../src/shared/agent-session/lifecycle/provider-switch/agent-session-provider-switch-release'
import { structuredTargetSelectionsEqual } from '../../../../../src/shared/agent-session/lifecycle/provider-switch/agent-session-provider-switch'
import type { StructuredAgentSessionTargetSelection as TargetSelection } from '../../../../../src/shared/agent-session/requests/structured-agent-session-send-mutation'
import {
  mobileNativeChatDraftDestination,
  readMobileNativeChatDraftInputs,
  updateMobileNativeChatDraftInputs,
  useMobileNativeChatDraftInputs
} from '../composer/drafts/mobile-native-chat-draft-inputs'
import type { MobileNativeChatSavedTargetSelection as SavedTarget } from '../composer/drafts/mobile-native-chat-saved-drafts'
import { mobileHarnessSwitchUnavailableReason } from './mobile-structured-agent-session-host-support'
import type {
  MobileStructuredAgentSessionArgs,
  MobileStructuredHarnessSwitch
} from './mobile-structured-agent-session-contract'
import type { MobileStructuredAgentMutate } from './use-mobile-structured-agent-mutation'

type Opt = {
  scopeKey: string
  fromAgent: string
  target: SavedTarget | null
  pending: boolean
  baseline?: TargetSelection | null
}
const setDraftTarget = (key: string, targetSelection: SavedTarget | undefined): boolean => {
  const dest = mobileNativeChatDraftDestination(key)
  return dest.active
    ? (updateMobileNativeChatDraftInputs(dest, (cur) => ({
        ...cur,
        targetSelection,
        targetSelectionTouched: true
      })),
      true)
    : false
}
const toDraft = (t: TargetSelection, from: string, modelLabel?: string): SavedTarget | undefined =>
  selectedAgentKey(t) === from
    ? undefined
    : { ...sendableTargetSelection(t), pickedFromAgent: from, ...(modelLabel && { modelLabel }) }
const sameModel = (a?: TargetSelection, b?: TargetSelection) =>
  a?.agent === b?.agent &&
  a?.codexProfileId === b?.codexProfileId &&
  a?.options?.model === b?.options?.model

export function useMobileStructuredHarnessSwitch(
  args: Pick<
    MobileStructuredAgentSessionArgs,
    | 'sessionId'
    | 'composerScopeKey'
    | 'enabled'
    | 'connected'
    | 'hostSupport'
    | 'hostAppVersion'
    | 'clientAppVersion'
  > & {
    sessionKey: string
    activeAgent: string | null
    activeCodexProfileId?: string | null
    stagedTargetSelection: TargetSelection | null | undefined
    mutate: MobileStructuredAgentMutate
  }
): MobileStructuredHarnessSwitch {
  const { sessionKey, activeAgent, enabled, connected, hostSupport } = args
  const activeKey = activeAgent && agentTargetKey(activeAgent, args.activeCodexProfileId)
  const canSwitchCodexProfiles = hostSupport?.codexProfileSwitch === true
  const hostStaged = args.stagedTargetSelection
  const released = isAgentSessionProviderSwitchReleased()
  const switchProvider = released && enabled && connected && hostSupport?.switchProvider === true
  const stagedSupported = switchProvider && hostSupport?.stagedTargetSelection === true
  const unavailableReason = mobileHarnessSwitchUnavailableReason(args)
  const draftKey =
    args.composerScopeKey ?? (args.sessionId ? `structured-target:${sessionKey}` : null)
  const watchesDraft = released && enabled && draftKey !== null
  const picked = useMobileNativeChatDraftInputs(watchesDraft ? draftKey : null, 'targetSelection')
  const [optimistic, setOptimistic] = useState<Opt | null>(null)
  const [hostRev, setHostRev] = useState(0)
  const seqRef = useRef(0)
  const lastHostRef = useRef<{ scope: string; target: SavedTarget } | null>(null)
  const live = { args, draftKey, switchProvider, stagedSupported, unavailableReason }
  const liveRef = useRef(live)
  const savedHost = recomputeOn([hostRev], () =>
    lastHostRef.current?.scope === sessionKey ? lastHostRef.current.target : undefined
  )
  const hostLabel = sameModel(savedHost, hostStaged ?? undefined)
    ? savedHost?.modelLabel
    : undefined
  const hostDraft = hostStaged && activeKey ? toDraft(hostStaged, activeKey, hostLabel) : undefined
  const saveHost = (s: string, t?: SavedTarget) => {
    lastHostRef.current = t
      ? { scope: s, target: t }
      : lastHostRef.current?.scope === s
        ? null
        : lastHostRef.current
  }
  useLayoutEffect(() => {
    liveRef.current = live
    if (hostStaged !== undefined) {
      saveHost(sessionKey, hostDraft)
    }
  })
  useEffect(() => {
    seqRef.current += 1
    return () => void (seqRef.current += 1)
  }, [sessionKey])

  const optValid =
    optimistic?.scopeKey === sessionKey &&
    optimistic.fromAgent === activeKey &&
    (optimistic.pending ||
      structuredTargetSelectionsEqual(hostStaged ?? undefined, optimistic.baseline ?? undefined))
  if (optimistic !== null && !optValid) {
    setOptimistic(null)
  }
  const activeOpt = optValid ? optimistic : null

  useEffect(() => {
    if (watchesDraft && draftKey && picked) {
      const stale =
        activeKey !== null &&
        (selectedAgentKey(picked) === activeKey || picked.pickedFromAgent !== activeKey)
      if (
        (stale || (stagedSupported && hostStaged !== undefined && !activeOpt)) &&
        readMobileNativeChatDraftInputs(draftKey).targetSelection === picked
      ) {
        setDraftTarget(draftKey, undefined)
      }
    }
  }, [activeKey, activeOpt, draftKey, hostStaged, picked, stagedSupported, watchesDraft])

  const switchTo = useCallback(
    async (
      agent: string,
      options?: Readonly<Record<string, string>>,
      modelLabel?: string,
      permissionMode?: string,
      codexProfileId?: string | null
    ): Promise<boolean> => {
      const cur = liveRef.current
      const {
        activeAgent: running,
        activeCodexProfileId,
        sessionId: sid,
        sessionKey: scope,
        mutate
      } = cur.args
      const from = running && agentTargetKey(running, activeCodexProfileId)
      const supportsProfiles = cur.args.hostSupport?.codexProfileSwitch === true
      if (codexProfileId && !supportsProfiles) {
        return false
      }
      if (!from || !sid || !cur.switchProvider) {
        if (agent !== running || !from) {
          return false
        }
        if (lastHostRef.current?.scope === scope) {
          lastHostRef.current = null
          setHostRev((n) => n + 1)
        }
        if (cur.draftKey) {
          setDraftTarget(cur.draftKey, undefined)
        }
        return true
      }
      const profile =
        codexProfileId === undefined && agent === running ? activeCodexProfileId : codexProfileId
      const req: TargetSelection = {
        ...agentTarget(agent, supportsProfiles ? (profile ?? null) : undefined),
        ...(options && { options }),
        ...(permissionMode && { permissionMode })
      }
      const next = toDraft(req, from, modelLabel)
      if (!cur.stagedSupported) {
        return cur.draftKey ? setDraftTarget(cur.draftKey, next) : false
      }
      const seq = ++seqRef.current
      setOptimistic({ scopeKey: scope, fromAgent: from, target: next ?? null, pending: true })
      const m = 'agentSession.setTargetSelection'
      const res = await mutate<AgentSessionTargetSelectionResult>(
        m,
        m,
        { targetSelection: next ? sendableTargetSelection(next) : null },
        () => seqRef.current === seq && liveRef.current.args.sessionKey === scope
      )
      if (seqRef.current !== seq || liveRef.current.args.sessionKey !== scope) {
        return res.status === 'accepted'
      }
      if (res.status !== 'accepted') {
        setOptimistic(null)
        return false
      }
      const acc = res.value?.stagedTargetSelection ?? null
      const accDraft = acc
        ? (toDraft(acc, from, sameModel(acc, req) ? modelLabel : undefined) ?? null)
        : null
      saveHost(scope, accDraft ?? undefined)
      const hostNow = liveRef.current.args.stagedTargetSelection
      const synced =
        hostNow !== undefined &&
        structuredTargetSelectionsEqual(hostNow ?? undefined, acc ?? undefined)
      const nextOpt = {
        scopeKey: scope,
        fromAgent: from,
        target: accDraft,
        pending: false,
        baseline: hostNow ?? null
      }
      setOptimistic(synced ? null : nextOpt)
      return true
    },
    []
  )

  const cancelSwitch = useCallback(
    async () =>
      liveRef.current.args.activeAgent ? switchTo(liveRef.current.args.activeAgent) : false,
    [switchTo]
  )

  const validDraft =
    activeKey &&
    picked &&
    selectedAgentKey(picked) !== activeKey &&
    picked.pickedFromAgent === activeKey
      ? picked
      : undefined
  const cur = !activeAgent
    ? undefined
    : switchProvider
      ? activeOpt
        ? (activeOpt.target ?? undefined)
        : stagedSupported && hostStaged !== undefined
          ? hostDraft
          : validDraft
      : released && enabled && !connected
        ? (savedHost ?? validDraft)
        : undefined
  const hostKnown = !stagedSupported || hostStaged !== undefined || activeOpt !== null
  const o = cur?.options
  return {
    activeAgent,
    activeCodexProfileId: args.activeCodexProfileId,
    canSwitchCodexProfiles,
    pendingSwitch: cur
      ? {
          ...agentTarget(cur.agent, cur.codexProfileId),
          ...(o?.model && { model: o.model }),
          ...(o?.effort && { effort: o.effort }),
          ...(o?.fastMode && { fastMode: o.fastMode }),
          ...(o?.serviceTier && { serviceTier: o.serviceTier }),
          ...(cur.modelLabel && { modelLabel: cur.modelLabel })
        }
      : null,
    queuedSwitchAgent: null,
    selectedAgent: cur?.agent ?? activeAgent,
    switching: switchProvider && activeOpt?.pending === true,
    ...(switchProvider &&
      activeAgent &&
      hostKnown && {
        targetSelection: cur
          ? sendableTargetSelection(cur)
          : agentTarget(activeAgent, canSwitchCodexProfiles ? args.activeCodexProfileId : undefined)
      }),
    ...(cur && {
      pickedTargetSelection: sendableTargetSelection(cur),
      ...(cur.modelLabel && { targetModelLabel: cur.modelLabel })
    }),
    unavailableReason: switchProvider && activeAgent ? null : unavailableReason,
    switchTo,
    cancelSwitch
  }
}
