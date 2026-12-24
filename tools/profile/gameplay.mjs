// One coordinate at a time. A goal always names its exact context. Never
// collapse raw coordinates by effective output before a semantic lookup.
import {rightNumericValue} from '../../apps/web/src/workspaces/NumericDesignGoal.tsx';
import {check, fields, list, offsets} from './inputs.mjs';
import {leftData, noSmashGoal} from './left-data.mjs';
import {rightData} from './right-data.mjs';

const commonMetrics = {
  x:'Effective X', y:'Effective Y', absX:'Absolute effective X', absY:'Absolute effective Y',
  angle:'Degrees from horizontal, negative down, same angle on either side',
  magnitude:'Effective length capped at 120',
};
const specialMetrics = {
  specialAngle:'Omnidirectional special angle in degrees after component truncation',
  specialMagnitude:'Omnidirectional special vector length capped after component truncation',
};
const scope = 'Ultimate 13.0.1, GameCube adapter. Each context is a separate use of a position. Game state and actual moves are not simulated.';
const positionIndex = (x,y) => y * 256 + x;

async function buildDataset(root, stick, setting) {
  const right = stick === 'right';
  const data = right ? await rightData(root, setting) : await leftData();
  const metrics = right ? commonMetrics : {...commonMetrics, ...specialMetrics};
  const points = [];
  for (const point of data.points) {
    if (right) {
      const {x,y} = point;
      point.metrics = {x, y, absX:Math.abs(x), absY:Math.abs(y),
        angle:rightNumericValue({metric:'angle'}, x, y),
        magnitude:rightNumericValue({metric:'magnitude'}, x, y)};
    }
    const index = positionIndex(point.raw_x, point.raw_y);
    check(point.metrics && !points[index], 'Invalid or duplicate raw coordinate.');
    points[index] = point;
  }
  check(data.points.length === 65536 && points.length === 65536, 'Incomplete stick coverage.');
  const maps = new Map(data.maps.map(map => [map.id,map]));
  check(maps.size === data.maps.length, 'Ambiguous map IDs.');
  return {
    info:{datasetId:data.datasetId, stick, setting, scope},
    metrics, maps, points,
    pointAt(raw) { return points[positionIndex(...raw)]; },
    getMap(id) {
      check(maps.has(id), 'Unknown map ' + id + ' for ' + stick + '. Run goals with the same stick and setting.');
      return maps.get(id);
    },
  };
}

export function gameData(root) {
  const datasets = new Map();
  return async ({stick = 'left', setting}) => {
    check(stick === 'left' || stick === 'right', 'Choose left or right for stick.');
    if (stick === 'right') check(['tilt','smash','special'].includes(setting), 'Specify the right stick setting: tilt, smash or special.');
    else check(setting === undefined, 'Only the right stick takes a setting.');
    const key = setting ?? 'left';
    if (!datasets.has(key)) datasets.set(key, buildDataset(root, stick, setting));
    return datasets.get(key);
  };
}

function goalOptions(map) {
  return map.shortcuts ? [...map.outcomes, ...map.shortcuts] : map.outcomes;
}

export function catalog(data, search = '') {
  const needle = search.trim().toLowerCase();
  const maps = [...data.maps.values()].filter(map =>
    [map.id, map.label, ...map.path, ...goalOptions(map).map(o => o.label)].some(text => text.toLowerCase().includes(needle)));
  return {...data.info, metrics:data.metrics, presets:data.info.stick === 'left' ? {'no-smash':noSmashGoal} : {}, maps};
}

function outcomes(map, point) {
  return map.resolve ? map.resolve(point) : map.outcomes.filter(o => o.matches(point.outputId)).map(o => o.label);
}

function criterion(data, goal, i) {
  const name = 'Goal ' + (i+1);
  fields(goal, name);
  if ('metric' in goal) {
    fields(goal, name, ['metric','min','max']);
    const {metric,min,max} = goal;
    check(typeof metric === 'string' && Object.hasOwn(data.metrics,metric), name + ' needs a supported metric.');
    check(Number.isFinite(min) && Number.isFinite(max) && min <= max, name + ' needs finite min <= max.');
    return {goal, matches:point => point.metrics[metric] >= min && point.metrics[metric] <= max};
  }
  if ('preset' in goal) {
    fields(goal, name, ['preset']);
    check(goal.preset === 'no-smash' && data.info.stick === 'left', name + ' has an unsupported preset.');
    goal = noSmashGoal;
  }
  fields(goal, name, ['map','outcome','anyOf','exclude']);
  const map = data.getMap(goal.map);
  const keys = ['outcome','anyOf','exclude'].filter(k => k in goal);
  check(keys.length === 1, name + ' needs exactly one of outcome, anyOf or exclude.');
  const key = keys[0];
  const wanted = key === 'outcome' ? [goal.outcome] : list(goal[key], key, 1);
  const allowed = goalOptions(map).map(o => o.label);
  for (const value of wanted) check(allowed.includes(value), name + ' has an unknown outcome for ' + map.id + '. Choose from ' + allowed.join(', '));
  const shortcuts = map.shortcuts?.filter(option => wanted.includes(option.label)) ?? [];
  const matches = point => (outcomes(map, point).some(value => wanted.includes(value)) ||
    shortcuts.some(option => option.matches(point.outputId))) !== (key === 'exclude');
  return {goal, map, matches};
}

// Rank only the feasible points. Further objectives break exact ties.
// Controller byte order makes ties deterministic across both data sources.
function ranking(data, supplied) {
  const specs = supplied === undefined ? [{metric:'magnitude',order:'max'}]
    : Array.isArray(supplied) ? list(supplied, 'rank', 1) : [supplied];
  const seen = new Set();
  for (const spec of specs) {
    fields(spec,'Ranking',['metric','order']);
    check(typeof spec.metric === 'string' && Object.hasOwn(data.metrics,spec.metric) && !seen.has(spec.metric),
      'Use distinct ranking metrics from ' + Object.keys(data.metrics).join(', '));
    seen.add(spec.metric);
    check(spec.order === 'max' || spec.order === 'min', 'Ranking order must be max or min.');
  }
  function compare(a,b) {
    for (const {metric,order} of specs) {
      const diff = a.metrics[metric] - b.metrics[metric];
      if (diff) return order === 'min' ? diff : -diff;
    }
    return 0;
  }
  return {specs, compare, sort:(a,b) => compare(a,b) || a.raw_x-b.raw_x || a.raw_y-b.raw_y};
}

function describe(point) {
  return {offset:[point.raw_x-128, point.raw_y-128], raw:[point.raw_x,point.raw_y], outputId:point.outputId, effective:point.metrics};
}

export function prepare(data, request, mode) {
  const evaluation = mode === 'evaluate';
  const extra = evaluation ? ['offset','maps'] : mode === 'verify' ? ['rank','coordinateOnly'] : ['rank'];
  fields(request, mode, ['stick','setting','goals',...extra]);
  const {goals = []} = request;
  list(goals, 'goals', mode === 'compatibility' ? 2 : 0);
  check(goals.length || evaluation || request.rank !== undefined, 'Provide goals or an explicit rank.');
  const criteria = goals.map((goal,i) => criterion(data,goal,i));
  const maps = new Set(criteria.flatMap(c => c.map ? [c.map] : []));
  if (evaluation) {
    const ids = request.maps === undefined ? (maps.size ? [] : [...data.maps.keys()]) : list(request.maps,'maps',1);
    for (const id of ids) maps.add(data.getMap(id));
  }
  const rank = ranking(data,request.rank);
  const info = {...data.info, goals:criteria.map(c => c.goal), maps:[...maps]};
  function evaluate(offset) {
    const point = data.pointAt(offsets(offset,'offset'));
    const results = [...maps].map(map => ({map:map.id, kind:map.kind, outcomes:outcomes(map, point)}));
    const matches = criteria.map(c => c.matches(point));
    const result = {...describe(point), results, matches, satisfied:matches.every(Boolean)};
    if (request.rank !== undefined) {
      const best = data.points.reduce((best,p) => (!best || rank.compare(p,best) < 0) && criteria.every(c => c.matches(p)) ? p : best, null);
      result.rank = rank.specs;
      result.best = best && describe(best);
      result.optimal = result.satisfied && !!best && rank.compare(point,best) === 0;
    }
    return result;
  }
  return {criteria, rank, info, evaluate};
}

// Group the actual intersections observed in the full scan. This retains
// higher-order conflicts even when every pair could share a point.
function intersections(criteria, points, rank) {
  const groups = new Map();
  const counts = criteria.map(() => 0);
  const pairs = criteria.map(() => counts.slice());
  for (const point of points) {
    const hits = [];
    criteria.forEach((c,i) => {
      if (!c.matches(point)) return;
      hits.push(i);
    });
    if (!hits.length) continue;
    const key = hits.join(',');
    const group = groups.get(key);
    if (!group) groups.set(key,{indices:hits, count:1, best:point});
    else {
      group.count++;
      if (rank.sort(point,group.best) < 0) group.best = point;
    }
  }
  const patterns = [...groups.values()].sort((a,b) => b.indices.length-a.indices.length || b.count-a.count);
  const full = patterns.find(group => group.indices.length === criteria.length);
  for (const {indices,count} of patterns) {
    for (const i of indices) {
      counts[i] += count;
      for (const j of indices) pairs[i][j] += count;
    }
  }
  return {feasibleCount:full?.count ?? 0, counts, pairs,
    patterns:patterns.map(({best,...rest}) => ({...rest,best:describe(best)}))};
}

export function query(data, request, mode, limit) {
  const {criteria, rank, info, evaluate} = prepare(data,request,mode);
  if (mode === 'evaluate') return {...info,...evaluate(request.offset)};
  const summary = {...info, rank:rank.specs, scanned:data.points.length};
  if (mode === 'compatibility') return {...summary,...intersections(criteria,data.points,rank)};
  const matches = data.points.filter(point => criteria.every(c => c.matches(point))).sort(rank.sort);
  const best = matches[0];
  const count = limit === 'all' ? matches.length : Number(limit ?? 20);
  check(limit === 'all' || (/^[1-9]\d*$/.test(limit ?? '20') && count >= 1 && count <= data.points.length),
    'Use a limit between 1 and 65536 or all.');
  const candidates = matches.slice(0,count).map(describe);
  const conflict = best ? undefined : criteria.length === 1 ? 'No coordinate meets the requirement.'
    : 'No shared coordinate. Run compatibility on this query to see which goals can share.';
  return {...summary, feasibleCount:matches.length, optimalCount:best ? matches.filter(p => rank.compare(best,p) === 0).length : 0,
    conflict, truncated:matches.length > count, candidates};
}
