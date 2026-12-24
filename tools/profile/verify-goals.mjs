import {check, fields} from './inputs.mjs';
import {inspectScenarios} from './scenarios.mjs';
import {prepare} from './gameplay.mjs';

const centered = pair => pair[0] === 128 && pair[1] === 128;

// Check conditions observable on controller reports, never infer game state.
// A projected C-stick rule describes a converted position only.
function contextIssues(info, data, previous, current) {
  const issues = new Set();
  const fresh = key => previous && !previous.output.buttons.includes(key) && current.output.buttons.includes(key);
  for (const map of info.maps) {
    if (map.kind !== 'gameplay') continue;
    if (info.stick === 'right') {
      if (!previous || !centered(previous.raw.left) || !centered(previous.raw.right) ||
          !centered(current.raw.left) || centered(current.raw.right) ||
          current.output.buttons.length || current.output.triggers.some(Boolean) || current.output.dpad) {
        issues.add('C-Smash needs both sticks centered on the preceding step, then a fresh right stick input alone.');
      }
      continue;
    }
    const {input_family:family, air_context:air} = map.context;
    const expected = family === 'SPECIAL' ? 'buttonB' : family === 'ATTACK' ? 'buttonA' : undefined;
    if (family === 'SPECIAL' && !fresh('buttonB')) issues.add('Show a fresh B press with a preceding B-released step.');
    if (family === 'ATTACK') {
      if (!fresh('buttonA')) issues.add('Show a fresh A press with a preceding A-released step.');
      if ((map.id === 'grounded_attacks.standing.neutral' || air) && (!previous || !centered(previous.raw.left)))
        issues.add('Show the left stick centered on the preceding step.');
      if (air && centered(current.raw.left)) issues.add('Aerial attacks require a fresh direction with A.');
      if (map.id === 'grounded_attacks.standing.forward' && (!previous || data.pointAt(previous.raw.left).metrics.x <= 0))
        issues.add('Show a prior forward input for the facing-right held-forward context.');
    }
    const {buttons,triggers,dpad} = current.output;
    if (!centered(current.raw.right) || triggers.some(Boolean) || dpad || buttons.some(key => key !== expected) ||
        (air && previous && !centered(previous.raw.right))) {
      issues.add('Test this left-stick action alone, with the right stick centered and no unrelated buttons, triggers or D-pad.');
    }
  }
  return [...issues];
}

export async function verifyGoals(profile, suite, dataset) {
  check(profile.project.package_settings.backends.includes(3), 'Gameplay checks require a GameCube profile. Other routes lack matching data.');
  const jobs = [];
  const {failures,...summary} = inspectScenarios(profile, suite, ({name,frames,i,checks}) => {
    const direct = new Set();
    for (const request of checks) jobs.push({name,frames,i,request,direct});
  });
  check(jobs.length, 'Provide at least one step with gameplay checks.');
  const reports = [];
  const contexts = new Map();
  for (const {name,frames,i,request,direct} of jobs) {
    fields(request,'Gameplay check');
    const {coordinateOnly = false} = request;
    check(typeof coordinateOnly === 'boolean', 'coordinateOnly must be true or false.');
    const data = await dataset(request);
    const {info,evaluate} = prepare(data, request, 'verify');
    const current = frames[i];
    const {stick,setting,datasetId} = info;
    for (const map of info.maps) {
      const key = datasetId + '/' + setting + '/' + map.id;
      contexts.set(key, {stick,setting,datasetId,...map});
      if (!coordinateOnly && map.kind === 'gameplay') direct.add(key);
    }
    const result = evaluate(current.output[stick+'Offset']);
    const issues = coordinateOnly ? [] : contextIssues(info,data,frames[i-1],current);
    if (direct.size > 1) issues.push('Test one direct gameplay context per step. Use coordinateOnly for alternative uses of one point.');
    const pass = result.satisfied && result.optimal !== false && !issues.length;
    const report = {
      scenario:name, step:i+1, held:current.held, stick, setting, datasetId, coordinateOnly,
      buttons:current.output.buttons, winner:current.output[stick+'Winner'], slot:current.output[stick+'Slot'],
      priority:current.output[stick+'Priority'], goals:info.goals, ...result, issues, pass,
    };
    reports.push(report);
    if (!pass) failures.push(report);
  }
  const details = {...summary, checks:reports.length, contexts:[...contexts.values()],
    scope:'Simulated GameCube outputs against supplied contexts. Confirm fighter, bindings, game state and timing in Ultimate. Projections and thresholds do not verify moves.'};
  if (failures.length) throw Object.assign(new Error(failures.length + ' failed checks or expectations.'), {details:{...details, failures}});
  return {...details, reports};
}
