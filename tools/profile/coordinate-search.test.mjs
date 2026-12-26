import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('cli.mjs', import.meta.url));
const travel = JSON.parse(readFileSync(new URL('examples/travel.query.json', import.meta.url)));
const neutral = 'grounded_attacks.standing.neutral';
const smash = {stick:'right', setting:'smash'};

// Run outside the checkout so all public commands exercise offline asset resolution.
function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'senscope-search-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  function invoke(ok, command, data, ...flags) {
    const args = [cli, command];
    if (data !== undefined) {
      writeFileSync(join(cwd, 'query.json'), JSON.stringify(data));
      args.push('query.json');
    }
    const child = spawnSync(process.execPath, [...args,...flags], {cwd, encoding:'utf8'});
    assert.equal(child.status, ok ? 0 : 1, child.stderr || child.stdout);
    assert.equal(ok ? child.stderr : child.stdout, '');
    const result = JSON.parse(ok ? child.stdout : child.stderr);
    assert.equal(result.ok, ok);
    return result;
  }
  return {
    run:(...args) => invoke(true, ...args),
    fail:(...args) => invoke(false, ...args).error,
    read:name => JSON.parse(readFileSync(join(cwd, name))),
  };
}

test('discover exact left-stick contexts, including supported fighters and the no-smash scope', t => {
  const {run} = workspace(t);
  const catalog = run('goals');
  assert.equal(catalog.stick, 'left');
  assert.equal(catalog.maps.length, 42);
  const aerials = catalog.maps.filter(m => m.id.startsWith('aerial_attack_selection.'));
  assert.deepEqual(aerials.map(m => m.context.fighter).sort(), ['Mario','Richter']);
  const attacks = catalog.maps.find(m => m.id === neutral);
  assert.ok(attacks.outcomes.some(o => o.label === 'U-Tilt'));
  assert.ok(attacks.outcomes.some(o => o.label === 'Downward F-Tilt'));
  assert.equal(catalog.presets['no-smash'].map, neutral);
  assert.equal(catalog.presets['no-smash'].exclude.length, 5);
});

test('standing side attacks retain the input context and use signed angles', t => {
  const {run} = workspace(t);
  const forward = 'grounded_attacks.standing.forward';
  const maps = [neutral,forward];
  const outcomes = offset => run('evaluate', {offset,maps}).results.map(result => result.outcomes[0]);
  assert.deepEqual(outcomes([53,-27]), ['Downward F-Tilt','Downward F-Tilt']);
  assert.deepEqual(outcomes([-66,30]), ['Upward S-Smash','Upward S-Smash']);
  assert.deepEqual(outcomes([60,0]), ['F-Smash','F-Tilt']);
  const search = outcome => run('solve', {goals:[{map:forward,outcome}]}, '--limit','1');
  assert.equal(search('Downward F-Tilt').feasibleCount, 5280);
  assert.equal(search('Upward F-Tilt').feasibleCount, 5280);
  assert.equal(search('Downward S-Smash').feasibleCount, 2739);
});

test('airborne eligibility overlaps and remains separate from a grounded platform drop', t => {
  const {run} = workspace(t);
  const map = 'aerial_movements.general.tap_jump_off';
  const ground = 'grounded_movements.standing.platform.tap_jump_off';
  const through = 'Platform fallthrough';
  const deep = [through, "Don't catch ledge", 'Fast fall eligible'];
  for (const [y,air,drop] of [
    [-44,['No Action'],false],[-45,[through],false],[-49,[through],false],
    [-50,deep,false],[-51,deep,true],[-80,deep,true],
  ]) {
    const point = run('evaluate', {offset:[0,y],maps:[map,ground]});
    assert.deepEqual(point.results[0].outcomes,air);
    assert.equal(point.results[1].outcomes.includes('Platform drop'),drop);
  }
  const solve = goals => run('solve', {goals}, '--limit','1').feasibleCount;
  assert.equal(solve([{map,outcome:through}]),18888);
  assert.equal(solve([{map,outcome:through},{map,exclude:["Don't catch ledge"]}]),2402);
  assert.equal(solve(deep.map(outcome => ({map,outcome}))),16486);
  assert.equal(solve([{map,outcome:through},{map:ground,exclude:['Platform drop']}]),3061);
  const maps = ['f15','f16_onward'].map(frame => 'grounded_movements.dashing.dash.'+frame+'.at_edge.tap_jump_on');
  for (const x of [54,60]) {
    const point = run('evaluate', {offset:[x,45],maps});
    assert.deepEqual(point.results.map(r => r.outcomes), [['Buffered Coyote Jump'],['Buffered Coyote Jump']]);
  }
});

test('walk, up tilt and Up-B intersect at 205 raw positions, ranked by signed effective X', t => {
  const {run, fail, read} = workspace(t);
  const receipt = run('solve', travel, '--limit', 'all', '--out', 'matches.json');
  const result = read(receipt.file);
  assert.equal(result.scanned, 65536);
  assert.equal(result.feasibleCount, 205);
  assert.equal(result.candidates.length, 205);
  assert.equal(result.truncated, false);
  const best = result.candidates[0];
  assert.deepEqual(best.offset, [46,52]);
  assert.deepEqual(best.raw, [174,180]);
  assert.deepEqual([best.effective.x,best.effective.y], [71,85]);
  assert.ok(result.candidates.every((p,i,a) => !i || p.effective.x <= a[i-1].effective.x));
  assert.match(fail('goals', undefined, '--out', receipt.file), /EEXIST/);
  assert.deepEqual(read(receipt.file), result);
});

test('raw center overrides Jab despite matching effective coordinates, and special metrics use their own vector', t => {
  const {run} = workspace(t);
  const goals = [{map:neutral, outcome:'Jab'}, {preset:'no-smash'}];
  const center = run('evaluate', {offset:[0,0], goals});
  const nearby = run('evaluate', {offset:[1,0], goals});
  assert.equal(center.outputId, nearby.outputId);
  assert.deepEqual(center.effective, nearby.effective);
  assert.deepEqual(center.results[0].outcomes, ['No Attack']);
  assert.deepEqual(center.matches, [false,true]);
  assert.deepEqual(nearby.matches, [true,true]);
  const strong = run('evaluate', {offset:[-66,-25], goals:[{preset:'no-smash'}]});
  assert.equal(strong.satisfied, false);
  assert.deepEqual(strong.results[0].outcomes, ['F-Smash']);
  const {x,y,absX,absY,magnitude,angle,specialMagnitude,specialAngle} = strong.effective;
  assert.deepEqual([x,y,absX,absY], [-118,-23,118,23]);
  assert.ok(angle < -11 && angle > -12);
  assert.deepEqual([magnitude,specialMagnitude,specialAngle], [120,118,0]);
});

test('numeric intervals are inclusive and affect feasibility before min/max tie breaking', t => {
  const {run} = workspace(t);
  const goals = [{metric:'y',min:-85,max:-85}, {metric:'angle',min:-51,max:-49}, {metric:'magnitude',min:110,max:111}];
  const rank = [{metric:'absX',order:'max'}, {metric:'x',order:'min'}];
  const result = run('solve', {goals,rank}, '--limit','1');
  assert.equal(result.truncated, true);
  assert.equal(result.candidates.length, 1);
  assert.deepEqual(result.candidates[0].offset, [-46,-52]);
});

test('three-way conflict survives every pairwise intersection', t => {
  const {run} = workspace(t);
  const goals = [{metric:'x',min:50,max:60}, {metric:'y',min:50,max:60}, {metric:'magnitude',min:0,max:60}];
  const result = run('compatibility', {goals});
  assert.equal(result.feasibleCount, 0);
  assert.ok(result.pairs.flat().every(count => count > 0));
  assert.ok(result.patterns.every(pattern => pattern.indices.length < 3));
  for (const [i,row] of result.pairs.entries()) {
    assert.equal(row[i], result.counts[i]);
    for (const [j,count] of row.entries()) {
      const observed = result.patterns.filter(p => p.indices.includes(i) && p.indices.includes(j));
      assert.equal(count, observed.reduce((n,p) => n+p.count, 0));
    }
  }
  const empty = run('solve', {goals});
  assert.deepEqual(empty.candidates, []);
  assert.equal(empty.feasibleCount, 0);
  assert.match(empty.conflict, /compatibility/);
});

test('right-stick setting controls conversion and keeps predictions separate from gameplay', t => {
  const {run} = workspace(t);
  const direct = 'grounded_attacks.standing.c_stick_smash.mario.facing_right.fresh_general';
  const catalog = run('goals', undefined, '--stick','right','--setting','smash','--search','mArIo');
  assert.ok(catalog.maps.some(m => m.id === direct && m.kind === 'gameplay'));
  assert.ok(catalog.maps.some(m => m.kind === 'projection'));
  assert.ok(catalog.maps.every(m => m.context.fighter === 'Mario'));
  const result = run('solve', {...smash, goals:[{map:direct, outcome:'Up Smash'}]});
  assert.equal(result.feasibleCount, 9854);
  assert.equal(result.scanned, 65536);
  for (const [setting,x] of [['tilt',75],['smash',100],['special',100]]) {
    const point = run('evaluate', {stick:'right', setting, offset:[127,0], maps:[neutral]});
    assert.deepEqual([point.effective.x,point.effective.y], [x,0]);
    assert.equal(point.results[0].kind, 'projection');
  }
  const map = 'aerial_movements.general.tap_jump_off';
  const point = run('evaluate', {...smash, offset:[0,-127], goals:[
    {map, anyOf:['Deadzone','Platform fallthrough']}, {map, outcome:"Fast fall eligible"},
  ]});
  assert.equal(point.results[0].kind, 'parameter');
  assert.deepEqual(point.results[0].outcomes, ["Platform fallthrough", "Don't catch ledge", "Fast fall eligible"]);
  assert.equal(point.satisfied, true);
});

test('reject unsupported contexts, invalid coordinates and misspelled requirements', t => {
  const {fail} = workspace(t);
  assert.match(fail('goals', undefined, '--stick','right'), /setting/);
  assert.match(fail('evaluate', {...smash, offset:[128,0]}), /offset/);
  assert.match(fail('solve', {...smash, goals:[{preset:'no-smash'}]}), /preset/);
  assert.match(fail('solve', {...smash, goals:[{metric:'specialAngle',min:0,max:45}]}), /metric/);
  assert.match(fail('solve', {goals:[{map:'aerial_attack_selection.pikachu.established_fall_frame_one', outcome:'Dair'}]}), /Unknown map/);
  assert.match(fail('solve', {goals:[{metric:'angle',min:15,max:10}]}), /min/);
  assert.match(fail('solve', {...travel, raank:travel.rank}), /unknown field/);
});

test('the handbook aerial and special example uses separate contexts and fractional numeric bounds', t => {
  const {run} = workspace(t);
  const query = {goals:[
    {map:'aerial_attack_selection.mario.established_fall_frame_one',outcome:'Dair'},
    {map:'special_action_selection.standing.frame_one',outcome:'Down-B'},
  ],rank:{metric:'x',order:'max'}};
  const solved = run('solve',query);
  assert.equal(solved.feasibleCount,11014);
  assert.equal(solved.candidates[0].effective.x,71);
  const evaluated = run('evaluate',{offset:[46,-52],goals:[...query.goals,{metric:'angle',min:-50.25,max:-50.1}]});
  assert.deepEqual(evaluated.matches,[true,true,true]);
  const richter = run('goals',undefined,'--search','Richter');
  assert.equal(richter.maps[0].inferred,true);
});

test('right-stick source outcomes exclude combined and avoidance shortcuts', t => {
  const {run} = workspace(t);
  const point = run('evaluate', {...smash, offset:[127,0], maps:[
    'grounded_movements.standing.ground.tap_jump_on',
    'special_action_selection.frame_one.standing',
    'aerial_movements.general.tap_jump_on',
  ]});
  assert.deepEqual(point.results[0].outcomes, ['Walk']);
  assert.deepEqual(point.results[1].outcomes, ['Weak Side-B']);
  assert.ok(!point.results[2].outcomes.includes('No jump'));
});

test('right-stick shortcuts still work in saved solve and verification queries', t => {
  const {run} = workspace(t);
  const special = 'special_action_selection.frame_one.standing';
  const movement = 'grounded_movements.standing.ground.tap_jump_on';
  const aerial = 'aerial_movements.general.tap_jump_on';
  const either = 'Side-B (either strength)';
  const query = {...smash, goals:[
    {map:special, outcome:either},
    {map:movement, anyOf:['No jump']},
    {map:aerial, outcome:'No jump'},
  ]};
  const solved = run('solve', query);
  assert.ok(solved.feasibleCount > 0);
  const checked = run('evaluate', {...query, offset:solved.candidates[0].offset});
  assert.deepEqual(checked.matches, [true,true,true]);
  assert.ok(checked.results[0].outcomes.some(label => ['Weak Side-B','Strong Side-B'].includes(label)));
  assert.ok(!checked.results.flatMap(r => r.outcomes).some(label => [either,'No jump'].includes(label)));
  const opposite = run('evaluate', {...smash, offset:[127,0], goals:[{map:special, exclude:[either]}]});
  assert.deepEqual(opposite.matches, [false]);
  const catalog = run('goals', undefined, '--stick','right','--setting','smash','--search',either);
  const entry = catalog.maps.find(map => map.id === special);
  assert.ok(entry.shortcuts.some(g => g.label === either));
  assert.ok(!entry.outcomes.some(g => g.label === either));
});
