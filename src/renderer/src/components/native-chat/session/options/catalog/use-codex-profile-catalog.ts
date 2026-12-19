import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { enrichCodexProfileCatalog } from '../../../../../../../shared/agent-accounts/codex/codex-profile-models'
import { agentPickerModels } from '../../../../../../../shared/agent-launch/picker/agent-launch-picker-catalog'
import type { AgentSessionModelCatalogResult } from '../../../../../../../shared/agent-session/agent-session-model-catalog-wire'
import type { RuntimeClientTarget } from '../../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { readHostModelCatalogSnapshot } from '@/runtime/native-chat/model-catalogs/host-model-catalog-snapshots'
import { readModelMenuCatalog } from '@/runtime/native-chat/model-catalogs/model-menu-catalog-read'
import { subscribeModelMenuInvalidation } from '@/runtime/native-chat/model-catalogs/model-menu-invalidation'

type Listing = Exclude<AgentSessionModelCatalogResult, { origin: 'unknown' }>
type ReadEvent = 'demand' | 'progress' | 'settled'

/** A session listing owns membership. The same host's launch menu can fill in missing metadata. */
export function useCodexProfileCatalog(args: {
  key: string | null
  enabled: boolean
  target: RuntimeClientTarget
  worktree?: string
  revision: string
  receive: (catalog: AgentSessionModelCatalogResult | null, event: ReadEvent) => void
}) {
  const { key, target, worktree, enabled, revision, receive } = args
  const [profile, setProfile] = useState<{
    key: string
    listing: AgentSessionModelCatalogResult
    event: ReadEvent
  }>()
  const [generation, invalidate] = useReducer((value: number) => value + 1, 0)
  const scope = key && JSON.stringify([key, worktree, generation])
  const [official, setOfficial] = useState<{ scope: string; listing: Listing }>()
  useEffect(
    () => (key && enabled ? subscribeModelMenuInvalidation(target, invalidate) : undefined),
    [key, enabled, target]
  )
  useEffect(() => {
    if (!scope || !enabled) {
      return
    }
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async (wait: boolean): Promise<void> => {
      const listing = await readModelMenuCatalog(
        { target, agent: 'codex', worktree },
        wait,
        controller.signal
      ).catch(() => undefined)
      if (!listing || controller.signal.aborted) {
        return
      }
      if (listing.origin !== 'unknown') {
        setOfficial({ scope, listing })
      }
      if (listing.listingInProgress || listing.waitExpired) {
        timer = setTimeout(() => void read(true), wait ? 1000 : 0)
      }
    }
    void read(false)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [scope, enabled, target, worktree, revision])
  const accept = useCallback(
    (listing: AgentSessionModelCatalogResult | null, event: ReadEvent) => {
      if (key && !(listing?.origin === 'unknown' && listing.listingInProgress)) {
        setProfile({ key, listing: listing ?? { origin: 'unknown' }, event })
      } else {
        receive(listing, event)
      }
    },
    [key, receive]
  )
  const catalog = useMemo(() => {
    if (!key) {
      return undefined
    }
    if (profile?.key !== key) {
      return null
    }
    if (profile.listing.origin === 'unknown') {
      return profile.listing
    }
    const known =
      official?.scope === scope
        ? official.listing
        : readHostModelCatalogSnapshot(target, 'codex', {
            newLaunch: true,
            seedsModel: true,
            worktree
          })
    const entry = { agent: 'codex' as const, catalog: known ?? { origin: 'unknown' as const } }
    return enrichCodexProfileCatalog(profile.listing, agentPickerModels(entry, 'chat'))
  }, [key, profile, official, target, worktree, scope])
  useEffect(() => {
    if (catalog && profile) {
      receive(catalog, profile.event)
    }
  }, [catalog, profile, receive])
  return { catalog, accept }
}
