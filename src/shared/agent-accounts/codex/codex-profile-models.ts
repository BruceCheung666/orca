import type { AgentSessionModelCatalogResult } from '../../agent-session/agent-session-model-catalog-wire'
import type { AgentSessionModelOption } from '../../agent-session/options/model-catalog/agent-session-model-option'
import { codexProfileModels, type CodexProfile } from './codex-profiles'

export function codexProfileModelOptions(
  profile: Pick<CodexProfile, 'model' | 'models' | 'modelCapabilities'>
): AgentSessionModelOption[] {
  const byId = new Map(profile.modelCapabilities?.map((row) => [row.id, row]))
  return codexProfileModels(profile).map((id) => {
    const declared = byId.get(id)
    const serviceTiers = declared?.serviceTiers?.map((value) => ({
      value,
      label: value === 'flex' ? 'Flex' : 'Fast'
    }))
    return {
      id,
      label: id,
      isDefault: id === profile.model,
      efforts:
        declared?.efforts?.map((value) => ({
          value,
          label: value === 'xhigh' ? 'Extra high' : value.charAt(0).toUpperCase() + value.slice(1)
        })) ?? [],
      ...(declared?.efforts === undefined ? { effortsKnown: false as const } : {}),
      ...(declared?.defaultEffort
        ? { defaultEffort: declared.defaultEffort, declaredDefaultEffort: declared.defaultEffort }
        : {}),
      ...(serviceTiers
        ? { serviceTiers, supportsFastMode: serviceTiers.some((tier) => tier.label === 'Fast') }
        : {})
    }
  })
}

/** Only the profile determines membership, order and the default model. */
export function enrichCodexProfileCatalog(
  catalog: Exclude<AgentSessionModelCatalogResult, { origin: 'unknown' }>,
  known: readonly AgentSessionModelOption[]
) {
  const byId = new Map(known.map((model) => [model.id, model]))
  const models = catalog.models.map((model) => {
    const match = byId.get(model.id)
    if (!match) {
      return model
    }
    const needsEfforts =
      model.effortsKnown === false && !model.efforts.length && !model.chatEfforts?.length
    const needsSpeed =
      catalog.fastModeSupport?.supported !== false &&
      model.serviceTiers === undefined &&
      model.supportsFastMode === undefined
    const speed = needsSpeed ? match : model
    const serviceTiers =
      speed.serviceTiers ??
      (speed.supportsFastMode ? [{ value: 'fast', label: 'Fast' }] : undefined)
    return {
      ...model,
      label: model.label === model.id ? match.label : model.label,
      description: model.description ?? match.description,
      ...(needsEfforts
        ? {
            efforts: match.efforts,
            effortsKnown: match.effortsKnown,
            chatEfforts: match.chatEfforts,
            defaultEffort: model.defaultEffort ?? match.defaultEffort,
            declaredDefaultEffort:
              model.declaredDefaultEffort !== undefined
                ? model.declaredDefaultEffort
                : (model.defaultEffort ?? match.declaredDefaultEffort)
          }
        : {}),
      ...(serviceTiers ? { serviceTiers } : {}),
      ...(needsSpeed && match.supportsFastMode !== undefined
        ? { supportsFastMode: match.supportsFastMode }
        : {})
    }
  })
  return {
    ...catalog,
    models,
    ...(catalog.fastModeSupport === undefined && models.some((model) => model.supportsFastMode)
      ? { fastModeSupport: { supported: true } }
      : {})
  }
}
