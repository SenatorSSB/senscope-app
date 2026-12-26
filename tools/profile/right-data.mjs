import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {
  loadRightStickGeometryBundle, loadRightStickParameterProjectionsBundle,
  loadRightStickStandingCSmashGameplayBundle,
} from '@senscope/dataset';
import {rightStickGeometryDatasetId} from '@senscope/domain';
import {rightStickGoalChoices} from '../../apps/web/src/workspaces/rightStickDesignGoals.ts';
import {describeRightStickMap, rightStickMapChoices} from '../../apps/web/src/workspaces/rightStickDesignMaps.ts';

const settings = {tilt:'C_STICK_TILT', smash:'C_STICK_SMASH', special:'C_STICK_SPECIAL'};

function describe(map) {
  const {id, label, path} = map.choice;
  const {scope, source, inferred, gameplay} = describeRightStickMap(map);
  const outcomes = [], shortcuts = [];
  for (const {choice, matches, threshold, shortcut} of rightStickGoalChoices([map])) {
    (shortcut ? shortcuts : outcomes).push({label:choice.label, matches, threshold});
  }
  // Keep the approved C-Smash map distinct from the original left-stick
  // rules projected onto the selected conversion. Thresholds can overlap.
  const evidence = gameplay
    ? {kind:'gameplay', context:map.bundle.source.context, sourceId:map.bundle.source.source_id}
    : {
      kind:map.entry.kind === 'PARAMETER_ELIGIBILITY' ? 'parameter' : 'projection',
      inferred:inferred || map.entry.kind === 'PARAMETER_ELIGIBILITY',
      context:map.entry.context, sourceId:map.entry.projection_id,
      sourceStick:map.entry.source_rule_input_source, triggerObserved:map.entry.right_stick_trigger_observed,
    };
  return {id, label, path, scope, source, inferred, ...evidence, outcomes, ...(shortcuts.length && {shortcuts})};
}

export async function rightData(root, setting) {
  if (!Object.hasOwn(settings, setting)) throw new Error('Choose a right-stick setting of tilt, smash or special.');
  const input = settings[setting];
  const asset = name => readFile(join(root, 'data', 'compiled', rightStickGeometryDatasetId, name));
  const decode = bytes => JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  const [geometryBytes, projectionBytes] = await Promise.all([
    asset('geometry.v1.json'), asset('parameter-projections.v1.json'),
  ]);
  // The production loaders verify both binary digests and context-specific
  // memberships. Copy just the file bytes, even for pooled Node buffers.
  const bytes = new Uint8Array(geometryBytes).buffer;
  const projections = await loadRightStickParameterProjectionsBundle(new Uint8Array(projectionBytes).buffer, bytes);
  const geometry = loadRightStickGeometryBundle(decode(bytes));
  const gameplay = input === 'C_STICK_SMASH'
    ? await loadRightStickStandingCSmashGameplayBundle(decode(await asset('standing-c-smash-general.v1.json')), bytes)
    : undefined;
  const maps = rightStickMapChoices(input, projections, gameplay).map(describe);
  const points = Array.from({length:256 * 256}, (_, index) => {
    const raw = {raw_x:index % 256, raw_y:Math.floor(index / 256)};
    const {outputId, effective} = geometry.lookup(input, raw);
    return {...raw, outputId, x:effective.x, y:effective.y};
  });
  return {datasetId:geometry.datasetId, maps, points};
}
