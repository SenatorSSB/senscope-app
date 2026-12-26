import {readFile} from 'node:fs/promises';
import {loadIndexedDatasetBundle} from '@senscope/dataset';
import {defaultLeftStickDataset} from '../../apps/web/src/dataset/defaultDataset.ts';
import {includeAerialDesignerDataset, aerialDesignScope} from '../../apps/web/src/dataset/aerialDesignerDataset.ts';
import {noSmashGroundedAttackSourceModel as noSmash} from '../../apps/web/src/realization/noSmashGroundedAttackSourceModel.ts';
import {check} from './inputs.mjs';

export const noSmashGoal = {
  map:noSmash.context.selectedMapVariantId,
  exclude:noSmash.sourceLabelBindings.map(binding => binding.sourceLabel),
};

const derived = {
  absX:'horizontal_component_magnitude', absY:'vertical_component_magnitude',
  angle:'angle_from_horizontal_deg', magnitude:'capped_l2_output_magnitude',
  specialAngle:'special_angle_from_horizontal_deg', specialMagnitude:'special_capped_l2_vector_magnitude',
};

export async function leftData() {
  const artifacts = await Promise.all(Object.entries(defaultLeftStickDataset.artifacts).map(async ([role,path]) =>
    [role, JSON.parse(await readFile(path, 'utf8'))]));
  const base = loadIndexedDatasetBundle(Object.fromEntries(artifacts));
  const {dataset, sources} = await includeAerialDesignerDataset(base, async path => new Uint8Array(await readFile(path)).buffer);
  const maps = dataset.getMapVariants().map(variant => {
    const id = variant.map_variant_id;
    const aerial = sources.find(item => item.map_variant_id === id);
    const src = aerial ?? dataset.semanticSources.find(item => item.map_variant_id === id);
    const labels = dataset.getGoalLabels(id);
    check(src && labels.length && (variant.semantic_lookup_policy === 'allowed' ||
      variant.source_authority === 'OWNER_APPROVED_RULE'), 'Unavailable outcome source for ' + id);
    const scope = aerial ? aerialDesignScope : src.scope;
    const inferred = aerial?.rule_provenance.angled_horizontal;
    const airborne = id.startsWith('aerial_movements.');
    const limitations = airborne ? [...src.limitations,
      'Platform fallthrough uses the inferred airborne boundary. Fast fall requires a downward flick while falling.']
      : inferred ? ['The angled horizontal cutoffs are inferred.'] : src.limitations;
    const path = aerial ? ['Aerial attacks', aerial.context_metadata.fighter] : scope.split(' / ').filter(s => s !== 'LEFT_STICK');
    return {
      id, label:variant.label, path, kind:'gameplay', scope, context:variant.context,
      sourceId:src.source_id, source:src.source_authority, limitations, inferred:airborne || !!inferred,
      outcomes:labels.map(label => ({label})),
      // One raw point may differ from the majority outcome of its effective class.
      resolve(point) {
        const outcome = dataset.getResolvedOutcome(id, point);
        check(outcome !== undefined, 'Missing raw outcome for ' + id);
        return dataset.getOutcomeGroup(id, outcome) ?? [outcome];
      },
    };
  });
  const metrics = new Map(dataset.effectiveOutputs.map(output => {
    const values = {x:output.effective_x, y:output.effective_y};
    for (const [field,id] of Object.entries(derived)) {
      values[field] = dataset.getScalarMetric(output.output_id, id)?.value;
      check(Number.isFinite(values[field]), 'Missing effective metric ' + id);
    }
    return [output.output_id, values];
  }));
  const points = dataset.rawToEffective.map(({raw_x,raw_y,output_id:outputId}) =>
    ({raw_x,raw_y,outputId, metrics:metrics.get(outputId)}));
  return {datasetId:dataset.datasetId, maps, points};
}
