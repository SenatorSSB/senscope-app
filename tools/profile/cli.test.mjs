import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const path = name => fileURLToPath(new URL(name, import.meta.url));
const recipe = path('examples/practice.recipe.json');
const checks = path('examples/practice.tests.json');

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'senscope-cli-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  function invoke(ok, ...args) {
    const child = spawnSync(process.execPath, [path('cli.mjs'), ...args], {cwd, encoding:'utf8', env:{...process.env,SENSCOPE_PYTHON:join(cwd,'no-serial-access')}});
    assert.equal(child.status, ok ? 0 : 1, child.stderr || child.stdout);
    assert.equal(ok ? child.stderr : child.stdout, '');
    const response = JSON.parse(ok ? child.stdout : child.stderr);
    assert.equal(response.ok, ok);
    return response;
  }
  return {
    run:(...args) => invoke(true, ...args),
    fail:(...args) => invoke(false, ...args),
    exists:file => existsSync(join(cwd, file)),
    text:file => readFileSync(join(cwd,file),'utf8'),
    read:file => JSON.parse(readFileSync(join(cwd, file), 'utf8')),
    write:(file, data) => writeFileSync(join(cwd,file), typeof data === 'string' ? data : JSON.stringify(data)),
  };
}

test('starter library preserves the owner’s functions and lighting on each physical plate', t => {
  const {run} = workspace(t);
  const full = {
    left:['LF3','LF5','LF2','LF1'], right:['RT3','RT2','RT5','RT4'],
    modifiers:['LT1','LT2','RF4'], buttons:['RT1','RF2','RF3','RF8','RF1','LF4','LT5','MB7'],
  };
  const split = {
    left:full.left, right:[], modifiers:['LT1','RF9','RF4'],
    buttons:['RT1','RF2','RF3','RF8','RF1','RF5','RF6','MB7'],
  };
  const fgc = {
    left:['LF8','LF7','LT6','LF6'], right:[], modifiers:['RF13','RF14','RF1'],
    buttons:['RF16','RF11','RF12','MB6','RF10','RF15','RF5','MB7'],
  };
  const ids = new Set();
  const original = JSON.parse(readFileSync(path('../../profiles/starters/starter-full.senscope.json'), 'utf8'));
  const source = JSON.parse(original.native_source_text);
  for (const [name,plate,keys] of [['Full',1,full],['Plat',4,full],['FGC',2,fgc],['Split',3,split]]) {
    const file = path('../../profiles/starters/starter-' + name.toLowerCase() + '.senscope.json');
    const p = run('inspect', file);
    assert.equal(p.name, 'Starter ' + name);
    assert.equal(p.metadata.layout_plate, plate);
    ids.add(p.metadata.project_id);
    assert.equal(p.wrapperRoundTrip, true);
    assert.equal(p.nameStorage, 'included');
    assert.deepEqual(p.modifiers.map(m => m.label), ['Base left stick','Base right stick','Tilt1','Tilt2','Flipper']);
    assert.deepEqual(p.metadata.package_settings.backends, original.package_settings.backends, name);
    for (const field of ['assets','modifiers','effects','axisPolicies']) {
      assert.deepEqual(p.source[field], source[field], name + ' ' + field);
    }
    const active = p.source.groups.filter(({base}) => base.modifier || base.directions.length || base.digital.length);
    const assigned = [...keys.left,...keys.right,...keys.modifiers,...keys.buttons];
    assert.deepEqual(active.map(g => g.physical).sort(), [...assigned].sort(), name);
    for (const group of p.source.groups) assert.ok(p.inputs.includes(group.physical), name + ' ' + group.physical);

    const leds = [{button:49, color:0x0ee081}]; // MB1 is the only lit menu button.
    function light(id, color) {
      if (id.startsWith('MB')) return;
      const bank = {LF:0,RF:16,LT:32,RT:40}[id.slice(0,2)];
      leds.push({button:bank + Number(id.slice(2)), color});
    }
    keys.left.forEach(id => light(id, 0x676363));
    keys.right.forEach(id => light(id, 0xf9d508));
    keys.modifiers.forEach(id => light(id, 0x03ccfe));
    const buttonColors = [0x0df328,0xfa0606,0x958383,0x958383,0xa00ccd,0xfb04f7,0xfb04f7];
    keys.buttons.forEach((id, i) => light(id, buttonColors[i]));
    const byButton = (a,b) => a.button - b.button;
    assert.deepEqual(p.metadata.package_settings.rgb.buttonColors.sort(byButton), leds.sort(byButton), name);

    const holds = keys.modifiers.map(id => id + '+' + keys.left[3]);
    const steps = [...assigned,...holds,'-'];
    const {frames} = run('simulate', file, '--steps', steps.join(';'));
    const output = new Map(frames.map((frame, i) => [steps[i], frame.output]));
    assert.deepEqual(keys.left.map(id => output.get(id).leftOffset), [[-67,0],[0,-77],[0,77],[67,0]]);
    if (keys.right.length) {
      assert.deepEqual(keys.right.map(id => output.get(id).rightOffset), [[-100,0],[0,-100],[0,100],[100,0]]);
    } else {
      for (const frame of frames) assert.deepEqual(frame.output.rightOffset, [0,0]);
    }
    assert.deepEqual(keys.modifiers.map(id => output.get(id).modifiers), [['Tilt1'],['Tilt2'],['Flipper']]);
    assert.deepEqual(holds.map(id => output.get(id).leftOffset), [[59,0],[35,0],[-59,0]]);
    assert.deepEqual(keys.buttons.map(id => output.get(id).buttons),
      [['buttonA'],['buttonB'],['buttonX'],['buttonY'],['buttonR'],['triggerLDigital'],['triggerRDigital'],['start']]);
    assert.deepEqual(output.get(keys.buttons[5]).triggers, [254,0]);
    assert.deepEqual(output.get(keys.buttons[6]).triggers, [0,254]);
  }
  assert.equal(ids.size, 4);
});

test('the checked-in recipe produces an importable project and satisfies its independent examples', t => {
  const {run, read, fail} = workspace(t);
  const profile = 'practice.json';
  const built = run('create', '--name', 'Practice', '--recipe', recipe, '--out', profile);
  assert.equal(built.wrapperRoundTrip, true);
  assert.equal(built.bodyBytes + built.remainingBodyBytes, 3336);
  assert.equal(read(profile).native_format_version, 3);
  assert.equal(run('validate', profile).packageSha256, built.packageSha256);
  const passed = run('test', profile, checks);
  assert.deepEqual([passed.scenarios, passed.steps, passed.assertions], [5, 24, 42]);
  const {frames} = run('simulate', profile, '--steps', 'RF1;RF1+LT3;LT3;-');
  assert.deepEqual(frames.map(f => f.output.buttons), [['buttonA'],['buttonX'],[],[]]);
  assert.deepEqual(frames.at(-1).released, ['LT3']);
  const inspected = run('inspect', profile);
  assert.deepEqual(inspected.layers, ['Thumb X']);
  assert.ok(inspected.modifiers.some(m => m.label === 'Mode'));
  assert.ok(inspected.source.groups.length);
  assert.match(fail('create', '--name', 'Other', '--out', profile).error, /EEXIST/);
  assert.equal(read(profile).package_settings.name, 'Practice');
});

test('each plate has a working starter and enabled devices govern trigger generation', t => {
  const {run, fail} = workspace(t);
  for (const plate of ['everything','split-fgc','platform-fighter','fgc']) {
    const profile = plate + '.json';
    const routes = plate === 'fgc' ? 'switch' : 'gamecube,switch';
    run('create', '--name', 'Practice', '--plate', plate, '--backends', routes, '--out', profile);
    const {frames} = run('simulate', profile, '--steps', plate === 'fgc' ? 'RF1;LT6' : 'RF1;LT1');
    assert.deepEqual(frames[0].output.buttons, ['buttonA']);
    assert.deepEqual(frames[1].output.buttons, ['triggerLDigital']);
    assert.deepEqual(frames[1].output.triggers, [plate === 'fgc' ? 0 : 254, 0]);
  }
  assert.match(fail('simulate', 'fgc.json', '--steps', 'LT3').error, /Unavailable button LT3/);
});

test('draft keeps identity and native package, valid-but-wrong edits fail behavior tests', t => {
  const {run, read, write, fail} = workspace(t);
  const built = run('create', '--name', 'Practice', '--recipe', recipe, '--out', 'project.json');
  run('inspect', 'project.json', '--out', 'draft.json');
  const draft = read('draft.json');
  assert.equal(draft.metadata.native_source_text, undefined);
  assert.equal(draft.metadata.project_id, read('project.json').project_id);
  assert.equal(run('export', 'draft.json', '--out', 'copy.json').packageSha256, built.packageSha256);
  assert.equal(run('export', 'project.json', '--out', 'exact.json').packageSha256, built.packageSha256);
  assert.deepEqual(read('exact.json'), read('project.json'));
  draft.source.groups.find(row => row.physical === 'RF1').overrides[0].bundle.digital = ['buttonB'];
  write('changed.json', draft);
  run('export', 'changed.json', '--out', 'revised.json');
  assert.notEqual(run('validate', 'revised.json').packageSha256, built.packageSha256);
  const result = fail('test', 'revised.json', checks);
  assert.deepEqual(result.failures[0], {
    scenario:JSON.parse(readFileSync(checks, 'utf8')).scenarios[0].name, step:2, held:['RF1','LT3'],
    field:'buttons', expected:['buttonX'], actual:['buttonB'],
  });
});

test('reject malformed or nonmatching inputs without creating files', t => {
  const {run, fail, write, read, exists} = workspace(t);
  write('a.json', {format:'senscope-glyph-project', native_format_version: 99});
  fail('validate', 'a.json');
  fail('create', '--name', 'A', '--name', 'B', '--out', 'out.json');
  fail('create', '--name', 'Practice', '--backends', 'all', '--out', 'out.json');
  fail('create', '--name', 'Practice', '--profile', 'bad', '--out', 'out.json');
  for (const spec of [
    '{"buttons":{},"buttons":{}}',
    {layers:[{name:'Base',hold:['LT3'],buttons:{RF1:{digital:['buttonA']}}}]},
    {modifiers:[{name:'Base right stick',stick:'rightStick',offsets:{5:[0,0]}}]},
    {starterButtons:'false'},
    {baseOffsets:{leftStick:{10:[0,0]}}},
    {buttons:{MB1:{digital:['buttonA']}}},
    {buttons:{RF1:{digital:['buttonA'], direcitons:['leftStickUp']}}},
    {modifiers:[{name:'Bad', stick:'leftStick', offsets:{5:[-129,0]}}]},
    {rules:[{stick:'leftStick', holds:[['RF5']], modifier:'Unknown'}]},
    {axisPolicies:{lsHorizontal:'off'}},
  ]) {
    write('recipe.json', spec);
    fail('create', '--recipe', 'recipe.json', '--name', 'Practice', '--out', 'out.json');
  }
  run('create', '--name', 'A', '--out', 'p.json');
  run('inspect', 'p.json', '--out', 'd.json');
  const draft = read('d.json');
  draft.source.groups[0].physical = 'RF4';
  write('duplicate.json', draft);
  assert.match(fail('export', 'duplicate.json', '--out', 'out.json').error, /duplicate physical group/);
  draft.source.groups[0].physical = 'LF14';
  write('hidden.json', draft);
  assert.match(fail('export', 'hidden.json', '--out', 'out.json').error, /Unavailable assignment/);
  assert.equal(exists('out.json'), false);
});

test('a malformed test cannot report a pass', t => {
  const {run, fail, write} = workspace(t);
  run('create', '--name', 'Practice', '--out', 'p.json');
  for (const steps of [[], [{held:[], expect:{}}], [{held:[], expect:{butons:[]}}], [{held:['RF1','RF1'], expect:{buttons:['buttonA']}}]]) {
    write('tests.json', {scenarios:[{name:'Empty',steps}]});
    fail('test', 'p.json', 'tests.json');
  }
});

test('nested sublayers require the parent, including its blockers, and restore on release', t => {
  const {run, write} = workspace(t);
  write('recipe.json', {
    layers:[
      {name:'Thumb X', hold:['LT3'], blockedBy:['RF4'], buttons:{RF1:{digital:['buttonX']}}},
      {name:'Thumb B', from:'Thumb X', hold:['LT4'], buttons:{RF1:{digital:['buttonB']}}},
    ],
    dpad:'RF13',
  });
  run('create', '--name', 'Nested', '--recipe', 'recipe.json', '--out', 'p.json');
  const {frames} = run('simulate', 'p.json', '--steps', 'RF1+LT4;RF1+LT3+LT4;RF1+LT3;RF1+LT3+LT4+RF4;LF1+RF13');
  assert.deepEqual(frames.map(f => f.output.buttons), [['buttonA'],['buttonB'],['buttonX'],['buttonA','buttonY'],[]]);
  assert.deepEqual(frames[1].output.layers, ['Thumb X','Thumb B']);
  assert.deepEqual(frames[3].output.layers, []);
  assert.equal(frames[4].output.dpad, 2);
  assert.deepEqual(frames[4].output.leftOffset, [0,0]);
});

test('guided draft export moves a linked GameCube trigger and removes generated presses when disabled', t => {
  const {run, read, write} = workspace(t);
  run('create', '--name', 'Shields', '--backends', 'gamecube,switch', '--out', 'project.json');
  run('inspect', 'project.json', '--out', 'draft.json');
  const draft = read('draft.json');
  const assignment = key => draft.source.groups.find(group => group.physical === key).base;
  assignment('LT1').digital = [];
  assignment('RF2').digital = ['triggerLDigital'];
  write('changed.json', draft);
  run('export', 'changed.json', '--out', 'moved.json');
  const frames = run('simulate', 'moved.json', '--steps', 'LT1;RF2;-').frames;
  assert.deepEqual(frames.map(f => f.output.buttons), [[], ['triggerLDigital'], []]);
  assert.deepEqual(frames.map(f => f.output.triggers), [[0,0], [254,0], [0,0]]);
  draft.metadata.package_settings.backends = [7];
  write('switch.json', draft);
  run('export', 'switch.json', '--out', 'switched.json');
  assert.deepEqual(run('simulate', 'switched.json', '--steps', 'RF2').frames[0].output.triggers, [0,0]);
});

test('a blank recipe keeps both base sticks and honors individual asymmetric direction slots', t => {
  const {run, write} = workspace(t);
  write('scratch.json', {
    starterButtons:false,
    baseOffsets:{leftStick:{6:[45,0]},rightStick:{8:[15,80]}},
    buttons:{LF1:{directions:['leftStickRight']},LF3:{directions:['leftStickLeft']},RT5:{directions:['rightStickUp']}},
  });
  run('create', '--name', 'Scratch', '--recipe', 'scratch.json', '--out', 'project.json');
  const {frames} = run('simulate', 'project.json', '--steps', 'RF1;LF1;LF3;RT5');
  assert.deepEqual(frames[0].output.buttons, []);
  assert.deepEqual(frames[1].output.leftOffset, [45,0]);
  assert.deepEqual(frames[2].output.leftOffset, [-67,0]);
  assert.deepEqual(frames[3].output.rightOffset, [15,80]);
  assert.equal(frames[3].output.rightSlot, 8);
});

test('unrelated edits to a controller read preserve digital-only L and a linked R', t => {
  const {run, read, write} = workspace(t);
  run('create', '--name', 'Read', '--backends', 'gamecube', '--out', 'project.json');
  const project = read('project.json');
  const source = JSON.parse(project.native_source_text);
  source.triggers = source.triggers.filter(rule => rule.target !== 'triggerL');
  project.authoring_origin = 'reconstructed';
  project.native_source_text = JSON.stringify(source);
  write('read.json', project);
  run('inspect', 'read.json', '--out', 'draft.json');
  const draft = read('draft.json');
  draft.source.assets.BaseLeft[5][0] = 170;
  write('edited.json', draft);
  run('export', 'edited.json', '--out', 'revised.json');
  const {frames} = run('simulate', 'revised.json', '--steps', 'LT1;RF6;LF1');
  assert.deepEqual(frames.map(f => f.output.buttons), [['triggerLDigital'], ['triggerRDigital'], []]);
  assert.deepEqual(frames.map(f => f.output.triggers), [[0,0], [0,254], [0,0]]);
  assert.deepEqual(frames[2].output.leftOffset, [42,0]);
});

test('finish checks the exact starting draft and tests before writing one new result beside it', t => {
  const {run, fail, read, write, exists} = workspace(t);
  const start = 'my profile.json', ready = 'my profile.ready.json';
  run('create', '--name', 'Practice', '--recipe', recipe, '--out', start);
  const original = read(start);
  run('inspect', start, '--out', 'draft.json');
  const draft = read('draft.json');
  assert.match(draft.baseProjectSha256, /^[a-f0-9]{64}$/);
  const complete = ['finish','draft.json','--from',start,'--tests',checks];
  write(start, {...original, stored_labels:[{slot:1, displayName:'New name'}]});
  assert.match(fail(...complete).error, /starting profile has changed/);
  write(start, original);
  write('draft.json', {...draft, metadata:{...draft.metadata, project_id:'unrelated'}});
  assert.match(fail(...complete).error, /different profile/);
  write('draft.json', {...draft, triggerContext:draft.triggerContext ? undefined : original.native_source_text});
  assert.match(fail(...complete).error, /triggerContext/);
  draft.source.groups.find(row => row.physical === 'RF1').overrides[0].bundle.digital = ['buttonB'];
  write('draft.json', draft);
  assert.equal(fail(...complete).failures[0].step, 2);
  assert.equal(exists(ready), false);
  write('updated.json',{scenarios:[{name:'replacement', steps:[
    {held:['RF1','LT3'], expect:{buttons:['buttonB']}},
    {held:['RF1'], expect:{buttons:['buttonA']}}
  ]}]});
  complete[complete.length - 1] = 'updated.json';
  const result = run(...complete);
  assert.equal(result.file, ready);
  assert.equal(result.assertions, 2);
  assert.equal(run('validate', ready).packageSha256, result.packageSha256);
  assert.deepEqual(read(start), original);
  assert.match(fail(...complete).error, /EEXIST/);
});

const travelRecipe = path('examples/travel.recipe.json');
const travelChecks = path('examples/travel.checks.json');

test('resolve independent slots from gameplay requests, test all uses, then verify the edited draft before handoff', t => {
  const {run, fail, read, write, exists} = workspace(t);
  const created = run('create','--name','Travel','--backends','gamecube','--recipe',travelRecipe,
    '--goals',travelChecks,'--out','start.json');
  assert.deepEqual(created.selections.map(s => [s.label,s.feasibleCount,s.chosen.offset]),
    [['Travel direction 3',196,[43,-49]],['Travel direction 9',205,[46,52]]]);
  assert.equal(created.gameplay.checks,6);
  assert.equal(created.gameplay.reports[0].optimal,true);
  run('inspect','start.json','--out','draft.json');
  const draft = read('draft.json');
  const travel = Object.values(draft.source.assets).find(a => a[8]?.[0] === 174);
  travel[8] = [173,179]; // still feasible but no longer optimal
  write('changed.json',draft);
  write('buttons.json',{scenarios:[{name:'hold',steps:[{held:['LT5','RF1'],expect:{buttons:['buttonA']}}]}]});
  const flags = ['--from','start.json','--goals',travelChecks,'--tests','buttons.json'];
  const check = fail('finish','changed.json',...flags).failures[0];
  assert.equal(check.satisfied, true);
  assert.equal(check.optimal, false);
  assert.deepEqual(check.best.offset,[46,52]);
  assert.equal(exists('start.ready.json'), false);
  assert.equal(run('verify-goals','draft.json',travelChecks).checks,6);
  assert.equal(run('finish','draft.json',...flags).gameplay.checks,6);
  assert.deepEqual(read('start.ready.json'),read('start.json'));
});

test('test the actual priority winner, release, SOCD and controller action before accepting gameplay goals', t => {
  const {run, fail, write, exists} = workspace(t);
  run('create','--name','Practice','--recipe',recipe,'--out','profile.json');
  const neutral = {goals:[{metric:'x',min:0,max:0},{metric:'y',min:0,max:0}]};
  const tilt = {goals:[{map:'grounded_attacks.standing.neutral',outcome:'U-Tilt'}]};
  const steps = [
    {held:['LF1','RF8','LT5'],expect:{leftWinner:'MX1',leftSlot:6}},
    {held:['LF1','RF8','LT5','RF9'],checks:[neutral]},
    {held:['LF1','RF8','LT5'],expect:{leftOffset:[20,0]}},
    {held:[]},
    {held:['LF1','LF3'],checks:[neutral]},
  ];
  const suite = () => write('checks.json',{scenarios:[{name:'overlap',steps}]});
  suite();
  const passed = run('verify-goals','profile.json','checks.json');
  assert.equal(passed.reports[0].slot,null);
  assert.equal(passed.reports[1].slot,5);
  steps[1].checks = [{goals:[{metric:'x',min:1,max:120}]}];
  suite();
  const failed = fail('export','profile.json','--out','bad.json','--goals','checks.json').failures[0];
  assert.equal(failed.step,2);
  assert.deepEqual(failed.offset,[0,0]);
  assert.equal(exists('bad.json'),false);
  steps.splice(0,steps.length,{held:[]},{held:['LF2'],checks:[tilt]});
  suite();
  assert.match(fail('verify-goals','profile.json','checks.json').failures[0].issues[0],/fresh A/);
});

test('right-stick gameplay checks require a fresh unaccompanied C-Smash and the right route', t => {
  const {run, fail, write} = workspace(t);
  const right = {stick:'right',setting:'smash',goals:[{map:'grounded_attacks.standing.c_stick_smash.mario.facing_right.fresh_general',outcome:'Up Smash'}]};
  const steps = [{held:[]},{held:['RT5'],checks:[right]}];
  const suite = () => write('right.json',{scenarios:[{name:'fresh',steps}]});
  suite();
  run('create','--name','Practice','--backends','switch','--out','switch.json');
  assert.match(fail('verify-goals','switch.json','right.json').error,/GameCube/);
  run('create','--name','Practice','--out','p.json');
  const result = run('verify-goals','p.json','right.json');
  assert.equal(result.contexts[0].kind,'gameplay');
  steps.push({held:['RT5','RF1'],checks:[right]});
  suite();
  const failure = fail('verify-goals','p.json','right.json').failures[0];
  assert.equal(failure.satisfied,true);
  assert.match(failure.issues[0],/C-Smash/);
});

test('solve with decimal bounds and reject impossible, misspelled or ambiguous requests without writing', t => {
  const {run, fail, write, exists} = workspace(t);
  const solve = {goals:[{metric:'angle',min:49.9,max:50.5}],rank:{metric:'x',order:'max'}};
  const create = ['create','--name','Angles','--recipe','angle.json','--out','p.json'];
  const base = request => write('angle.json',{baseOffsets:{leftStick:{9:{solve:request}}}});
  base({...solve,stick:'right',setting:'tilt'});
  assert.match(fail(...create).error,/mismatched stick/);
  base({goals:solve.goals});
  assert.match(fail(...create).error,/explicit rank/);
  base({...solve,goals:[{metric:'magnitude',min:121,max:130}]});
  assert.match(fail(...create).error,/no matching coordinate/);
  base({...solve,ranking:solve.rank});
  assert.match(fail(...create).error,/unknown field/);
  base(solve);
  assert.match(fail(...create,'--backends','switch').error,/GameCube/);
  assert.equal(exists('p.json'),false);
  const {angle} = run(...create).selections[0].chosen.effective;
  assert.ok(angle >= 49.9 && angle <= 50.5);
  write('bad.json',{scenarios:[{name:'empty',steps:[{held:[]}]}]});
  assert.match(fail('verify-goals','p.json','bad.json').error,/at least one/);
});

test('reject mixed moves and extra inputs during direct gameplay checks, distinguish coordinate-only checks', t => {
  const {run, fail, write} = workspace(t);
  const dair = {goals:[{map:'aerial_attack_selection.mario.established_fall_frame_one',outcome:'Dair'}]};
  const downB = {goals:[{map:'special_action_selection.standing.frame_one',outcome:'Down-B'}]};
  run('create','--name','Isolated','--out','p.json');
  const scenario = (name, keys, checks) => ({name,steps:[{held:[]},{held:keys,checks}]});
  const attack = ['LF5','RF1'];
  write('combined.json',{scenarios:[
    scenario('simultaneous', [...attack,'RF2'], [dair,downB]),
    scenario('jump', [...attack,'RF3'], [dair]),
    scenario('shield', [...attack,'LT1'], [dair]),
    scenario('C-stick', [...attack,'RT5'], [dair]),
    scenario('movement', ['LF1','RF1'], [{goals:[{map:'grounded_movements.standing.ground.tap_jump_off',outcome:'Dash'}]}]),
  ]});
  const errors = fail('verify-goals','p.json','combined.json').failures;
  assert.equal(errors.length,6);
  assert.ok(errors.every(report => report.satisfied && report.issues.length));
  const scenarios = [
    scenario('attack',attack,[dair]),
    scenario('B',['LF5','RF2'],[downB]),
    scenario('point',['LF5'],[{coordinateOnly:true,goals:[...dair.goals,...downB.goals]}]),
  ];
  write('isolated.json',{scenarios});
  assert.equal(run('verify-goals','p.json','isolated.json').checks,3);
  write('empty.json',{scenarios:[...scenarios,{name:'empty',steps:[{held:[]}]}]});
  assert.match(fail('verify-goals','p.json','empty.json').error,/at least one/);
});

test('named set, route defaults, edits, explanation and complete replacement plan',t=>{
  const {run,read,fail,write,exists,text}=workspace(t);
  const a=run('create','--name','Practice','--recipe',recipe,'--out','a.json');
  assert.equal(a.nameStorage,'included');
  run('explain','a.json','--out','guide.txt');
  assert.match(text('guide.txt'),/Mode \+ X1 → MX1/);
  assert.match(text('guide.txt'),/In Thumb X → X/);
  run('create','--name','Second','--backends','switch','--out','b.json');
  const set=run('set-create','a.json','b.json','--defaults','gamecube=1,switch=2','--out','s.json');
  assert.equal(run('set-validate','s.json').digest,set.digest);
  assert.match(fail('set-create','a.json','a.json','--out','d.json').error,/Duplicate/);
  assert.match(fail('set-create','b.json','--defaults','gamecube=1','--out','d.json').error,/incompatible/);
  assert.equal(exists('d.json'),false);
  const summary=run('set-inspect','s.json').profiles[0];
  assert.ok(summary.buttons.some(b=>b.button==='RF8' && b.base.includes('Mode')));
  assert.ok(summary.stickRules.some(r=>r.asset==='MX1' && r.modifiers.includes('Mode')));
  assert.ok(summary.conditions.some(c=>c.name==='Thumb X'));
  run('set-extract','s.json','--slot','1','--out','copy.json');
  assert.deepEqual(read('a.json'),read('copy.json'));
  const edited=read('copy.json');
  edited.package_settings.name='New';
  write('changed.json',edited);
  const edit=run('set-edit','s.json','--replace','1','--profile','changed.json','--order','2,1','--out','t.json');
  const {digest}=edit;
  assert.equal(set.rows[0].operation,undefined);
  assert.match(fail('set-validate','a.json').error,/one profile/);
  const diff=run('glyph-plan','s.json','t.json');
  assert.deepEqual(diff.rows.map(r=>[r.previousSlot,r.operation]),[[2,'retain'],[1,'update']]);
  assert.deepEqual(diff.defaults.map(d=>d.slot),[2,1]);
  assert.deepEqual(edit.rows,diff.rows);
  const response=run('set-finish','t.json','--from','s.json');
  assert.equal(response.file,'s.ready.json');
  assert.equal(response.digest,digest);
  assert.deepEqual(read(response.file),read('t.json'));
  assert.match(fail('set-finish','t.json','--from','s.json').error,/EEXIST/);
  const reread=read('t.json');
  const id=reread.profiles[1].project_id=crypto.randomUUID();
  reread.defaults.gamecube=id;
  reread.profiles[1].package_settings.rank=3;
  write('export.json',reread);
  assert.equal(run('glyph-verify','t.json','export.json').status,'matched');
  assert.match(fail('set-finish','export.json','--from','t.json').error,/original project ID/);
  assert.match(fail('glyph-verify','t.json','s.json').error,/Slot 1/);
  reread.defaults.switch=id;
  write('wrong.json',reread);
  assert.match(fail('glyph-verify','t.json','wrong.json').error,/default for switch/);
  const backup={...edited,project_id:crypto.randomUUID(),package_settings:{...edited.package_settings,rank:98}};
  write('backup.json',backup);
  assert.match(fail('set-edit','s.json','--replace','1','--profile','backup.json','--out','bad.json').error,/IDs differ/);
  const copied=run('set-edit','s.json','--copy-over','1','--profile','backup.json','--order','2,1','--out','copied.json');
  assert.equal(copied.digest,digest);
  assert.deepEqual(read('backup.json'),backup);
  const removed=run('set-edit','t.json','--remove','1','--out','one.json');
  assert.deepEqual(removed.removed.map(r=>r.name),['Second']);
  assert.deepEqual(removed.clearedDefaults,['switch']);
  assert.deepEqual(removed.defaults.map(d=>[d.mode,d.slot]),[['gamecube',1]]);
  assert.deepEqual(run('glyph-plan','t.json','one.json').removed,removed.removed);
  const none=run('set-edit','t.json','--defaults','switch=none','--out','none.json');
  assert.deepEqual(none.clearedDefaults,['switch']);
  assert.match(fail('glyph-verify','none.json','t.json').error,/Unexpected saved default for switch/);
  assert.match(fail('set-edit','t.json','--remove','1,1','--out','bad.json').error,/only once/);
  assert.match(fail('set-edit','t.json','--remove','2','--order','1','--out','bad.json').error,/separate/);
  assert.match(fail('set-edit','t.json','--remove','1,2','--out','bad.json').error,/ABI3 set/);
  assert.match(fail('set-edit','t.json','--defaults','typo=none','--out','bad.json').error,/mode/);
  assert.match(fail('set-finish','one.json','--from','t.json').error,/original project ID/);
  assert.match(fail('glyph-apply','t.json','--confirm',digest).error,/Unknown command/);
  assert.match(fail('glyph-status','t.json','--folder','.').error,/folder/);
  assert.match(fail('glyph-upload','t.json','--confirm',digest).error,/from-version/);
  assert.match(fail('glyph-upload','t.json','--from-version',digest,'--confirm',set.digest).error,/confirm/);
  assert.match(fail('glyph-upload','t.json','--from-version',digest,'--confirm',digest).error,/Python/);
  assert.match(fail('glyph-download').error,/--out/);
  assert.match(fail('glyph-status','s.json','t.json').error,/at most one/);
});

test('factory export embeds the complete ordered starter packages and preserves editable projects', t => {
  const {run, fail, read, text, write} = workspace(t);
  const sha256 = value => createHash('sha256').update(value).digest('hex');
  const a = run('factory-export', '--out', 'first');
  assert.equal(a.profiles, 4);
  const b = run('factory-export', '--out', 'second');
  assert.equal(a.includeSha256, b.includeSha256);
  assert.equal(text('first/StarterProfiles.inc'), text('second/StarterProfiles.inc'));
  assert.equal(text('first/manifest.json'), text('second/manifest.json'));
  fail('factory-export');
  fail('factory-export', '--out', 'first');
  const manifest = read('first/manifest.json');
  const include = text('first/StarterProfiles.inc');
  const arrays = [...include.matchAll(/uint8_t bytes(\w+)\[\] = \{([^}]+)\};/g)];
  const labels = ['Full', 'Plat', 'FGC', 'Split'];
  assert.equal(sha256(include), manifest.includeSha256);
  assert.deepEqual(arrays.map(m => m[1]), labels);
  assert.deepEqual([...include.matchAll(/\{bytes(\w+), sizeof\(bytes\1\)\}/g)].map(m=>m[1]),labels);
  assert.deepEqual(manifest.profiles.map(p => p.plate), [1,4,2,3]);
  const files = [];
  for (const [rank, row] of manifest.profiles.entries()) {
    const file = 'first/' + row.file;
    files.push(file);
    const original = readFileSync(path('../../profiles/starters/' + row.file), 'utf8');
    assert.equal(text(file), original);
    assert.equal(text('second/' + row.file), original);
    assert.equal(sha256(original), row.sourceSha256);
    const p = read(file);
    assert.equal(p.package_settings.rank, 0);
    assert.equal(row.rank, rank);
    assert.equal(row.nameStorage, 'included');
    assert.equal(p.glyph_source_pin, manifest.glyphSourcePin);
    p.package_settings.rank = rank;
    write('ranked.json', p);
    const validated = run('validate','ranked.json');
    const data = Buffer.from(arrays[rank][2].match(/0x[0-9a-f]{2}/g).map(Number));
    assert.equal(data.length, row.packageBytes);
    assert.equal(sha256(data), row.packageSha256);
    assert.equal(row.packageSha256, validated.packageSha256);
    p.glyph_source_pin = '0'.repeat(40);
    write('bad-pin.json',p);
    fail('validate','bad-pin.json');
  }
  const created = run('set-create', ...files, '--out','starters.json',
    '--defaults','dinput=1,xinput=1,gamecube=1,switch=1');
  assert.equal(created.digest, manifest.setDigest);
  assert.deepEqual(read('starters.json').defaults, manifest.defaults);
});

test('new profiles use reactivating 2IP and keep explicit and imported policies', t => {
  const {run, read, write} = workspace(t);
  const last = {lsHorizontal:'last', lsVertical:'last', rsHorizontal:'last', rsVertical:'last'};
  const neutral = Object.fromEntries(Object.keys(last).map(axis => [axis,'neutral']));
  run('create','--name','Ordered','--out','new.json');
  assert.deepEqual(run('inspect','new.json').source.axisPolicies,last);
  const steps = 'LF3;LF3+LF1;LF3+LF1;LF3;-;LF1+LF3;-';
  const timeline = file => run('simulate',file,'--steps',steps).frames.map(f => f.output.leftOffset[0]);
  assert.deepEqual(timeline('new.json'),[-67,67,67,-67,0,0,0]);
  write('recipe.json',{starterButtons:false,axisPolicies:{lsVertical:'neutral',rsHorizontal:'lastNoReactivation'}});
  run('create','--name','Custom','--recipe','recipe.json','--out','custom.json');
  assert.deepEqual(run('inspect','custom.json').source.axisPolicies,{...last,...read('recipe.json').axisPolicies});
  const old = read('new.json');
  old.native_source_text = JSON.stringify({...JSON.parse(old.native_source_text),axisPolicies:neutral});
  write('existing.json', old);
  run('export','existing.json','--out','reopened.json');
  assert.deepEqual(run('inspect','reopened.json').source.axisPolicies,neutral);
  assert.deepEqual(timeline('reopened.json'),[-67,0,0,-67,0,0,0]);
});
