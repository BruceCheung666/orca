import { expect, it } from 'vitest'
import { normalizeCodexProfiles } from './codex-profiles'
import { codexProfileCapabilities } from './codex-profile-capabilities'
import { codexProfileModelOptions, enrichCodexProfileCatalog } from './codex-profile-models'

it('preserves explicit exclusions across profile reloads while filling only missing capabilities', () => {
  const [profile] = normalizeCodexProfiles([
    {
      id: '10000000-0000-4000-a000-000000000001',
      name: 'Relay',
      baseUrl: 'https://relay.invalid/v1',
      apiKeyEnv: 'RELAY_API_KEY',
      model: 'limited',
      models: ['basic'],
      modelCapabilities: [
        codexProfileCapabilities('limited', { supportsFastMode: false }),
        codexProfileCapabilities('basic', { supportedReasoningEfforts: [] })
      ]
    }
  ])
  const catalog = enrichCodexProfileCatalog(
    { origin: 'probe', fetchedAt: 1, models: codexProfileModelOptions(profile) },
    ['official-only', 'basic', 'limited'].map((id) => ({
      id,
      label: id,
      isDefault: id === 'official-only',
      efforts: [{ value: 'high', label: 'High' }],
      serviceTiers: [{ value: 'priority', label: 'Fast' }]
    }))
  )
  expect(
    catalog.models.map(({ id, isDefault, efforts, serviceTiers }) => ({
      id,
      isDefault,
      efforts: efforts.map((item) => item.value),
      tiers: serviceTiers?.map((item) => item.value)
    }))
  ).toEqual([
    { id: 'limited', isDefault: true, efforts: ['high'], tiers: [] },
    { id: 'basic', isDefault: false, efforts: [], tiers: ['priority'] }
  ])
})
