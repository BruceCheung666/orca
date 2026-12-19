import { useEffect, useMemo, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { runtimeEnvironmentById } from '@/runtime/hosts/runtime-environment-catalog-index'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import { useRuntimeHostStatusViewSelector } from '@/store/slices/runtime-status/views/use-runtime-status-view'
import { isRemoteServerOlderThanClientVersion } from '../../../../../../../shared/remote-runtime/host-updates/remote-server-version-skew'
import type { NativeChatHarnessSwitchControl } from '../structured/use-native-chat-harness-switch'

let cachedClientAppVersion: string | null = null
let clientAppVersionPromise: Promise<string | null> | null = null

function readClientAppVersionOnce(): Promise<string | null> {
  if (cachedClientAppVersion !== null) {
    return Promise.resolve(cachedClientAppVersion)
  }
  clientAppVersionPromise ??= Promise.resolve(window.api?.updater?.getVersion?.())
    .then((version) => {
      const trimmed = typeof version === 'string' ? version.trim() : ''
      cachedClientAppVersion = trimmed || null
      return cachedClientAppVersion
    })
    .catch(() => null)
    .finally(() => {
      clientAppVersionPromise = null
    })
  return clientAppVersionPromise
}

function useClientAppVersion(enabled: boolean): string | null {
  const [version, setVersion] = useState<string | null>(() => cachedClientAppVersion)
  useEffect(() => {
    if (!enabled || cachedClientAppVersion !== null) {
      return
    }
    let cancelled = false
    void readClientAppVersionOnce().then((resolved) => {
      if (!cancelled && resolved !== null) {
        setVersion(resolved)
      }
    })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return cachedClientAppVersion ?? version
}

export function resetClientAppVersionForTests(): void {
  cachedClientAppVersion = null
  clientAppVersionPromise = null
}

export function useHarnessSwitcherLockReason(
  unavailable: NativeChatHarnessSwitchControl['unavailable']
) {
  const t = useTranslate()
  const hostName = useAppStateValue((state) =>
    unavailable
      ? runtimeEnvironmentById(state.runtimeEnvironments, unavailable.environmentId)?.name.trim() ||
        null
      : null
  )
  const needHostVersion = unavailable?.reason === 'host-unsupported'
  const hostAppVersion = useRuntimeHostStatusViewSelector(
    needHostVersion ? unavailable.environmentId : null,
    (entry) => entry?.status?.appVersion?.trim() || entry?.appVersion?.trim() || null
  )
  const clientAppVersion = useClientAppVersion(needHostVersion && hostAppVersion !== null)
  const hostOutdated =
    needHostVersion && isRemoteServerOlderThanClientVersion(hostAppVersion, clientAppVersion)
  return useMemo(() => {
    if (!unavailable) {
      return null
    }
    const host = hostName || t('components.native-chat.harnessSwitch.thisServer', 'this server')
    if (unavailable.reason === 'host-unreachable') {
      return t(
        'components.native-chat.harnessSwitch.hostUnreachable',
        "Can't reach {{host}}, so agents can't be switched right now",
        { host }
      )
    }
    if (hostOutdated) {
      return t(
        'components.native-chat.harnessSwitch.updateHostToSwitchAgents',
        'Switching needs a newer version on {{host}}',
        { host }
      )
    }
    return hostName
      ? t('components.native-chat.harnessSwitch.hostOff', "{{host}} can't switch agents yet", {
          host: hostName
        })
      : t('components.native-chat.harnessSwitch.serverOff', "This server can't switch agents yet")
  }, [hostName, hostOutdated, unavailable, t])
}
