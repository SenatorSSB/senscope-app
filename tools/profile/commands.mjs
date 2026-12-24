import {glyphCommands,runGlyph} from './glyph.mjs';
import {exportStarters} from './export-starters.mjs';
import {setCommands,runSet,explain,playerGuide} from './sets.mjs';
import {writeFile} from 'node:fs/promises';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {compileNativeAbi3, decodeAbi3Wrapper, parseNativeAbi3Source} from '@senscope/glyph-native';
import {
  abi3ProjectSource, createAbi3GlyphProject, exportAbi3GlyphProject, glyphPlateLabels,
  inspectPortableGlyphProject, newGlyphUltimateProfileDefaults, validateAbi3GlyphProject,
} from '@senscope/glyph-project';
import {describeGlyphBackend} from '@senscope/glyph-protocol/backends';
import {abi3GuidedTriggerEditor, abi3TriggerAuthoringSource, withAbi3GameCubeTriggers} from '../../apps/web/src/builder/abi3GameCubeTriggers.ts';
import {compileAbi3WorkingProfile} from '../../apps/web/src/builder/compileGlyphPackage.ts';
import {abi3LayerName, abi3LayoutPredicates, abi3ModifierName} from '../../apps/web/src/workspaces/abi3VisualModel.ts';
import {agentResultName, checkAgentProject, requireSameAgentProfile} from '../../apps/web/src/builder/agentProject.ts';
import {check, fields, readJson} from './inputs.mjs';
import {author} from './recipe.mjs';
import {catalog, gameData, query} from './gameplay.mjs';
import {verifyGoals} from './verify-goals.mjs';
import {holds, simulate, testScenarios} from './scenarios.mjs';

const searches = {
  goals: {files:0, options:['stick','setting','search','out']},
  solve: {files:1, options:['limit','out']},
  evaluate: {files:1, options:['out']},
  compatibility: {files:1, options:['out']},
};
const commands = {
  ...searches, ...setCommands, ...glyphCommands, explain:{files:1,options:['out']},
  'verify-goals': {files:2, options:[]},
  create:   {files:0, options:['name','out','plate','backends','recipe','goals']},
  'factory-export': {files:0, options:['out']},
  validate: {files:1, options:[]},
  inspect:  {files:1, options:['out']},
  simulate: {files:1, options:['steps']},
  test:     {files:2, options:[]},
  finish:   {files:1, options:['from','tests','goals']},
  export:   {files:1, options:['out','goals']},
};
const usage = [
  'create --name NAME --out PROFILE [--plate PLATE] [--backends BACKENDS] [--recipe RECIPE] [--goals CHECKS]',
  'finish DRAFT --from START.json --tests TESTS [--goals CHECKS]',
  'goals [--stick left|right] [--setting tilt|smash|special] [--search TEXT] [--out JSON]',
  'solve QUERY [--limit N|all] [--out JSON]', 'evaluate QUERY [--out JSON]',
  'compatibility QUERY [--out JSON]', 'verify-goals PROFILE_OR_DRAFT CHECKS',
  'explain PROFILE [--out GUIDE.txt]','set-create PROFILE... --out SET [--defaults gamecube=1,switch=2]',
  'set-validate SET','set-inspect SET','set-extract SET --slot N --out PROFILE',
  'set-edit SET --out NEW [--order 2,1] [--replace SLOT | --copy-over SLOT] [--profile FILE] [--append FILE] [--defaults switch=1,gamecube=none]',
  'set-edit SET --remove 1,3 --out NEW [--defaults switch=1]',
  'set-compare BEFORE AFTER','set-finish SET --from START.json','glyph-plan BEFORE AFTER',
  'glyph-download --out FILE [--port PORT]', 'glyph-status [SET] [--port PORT]',
  'glyph-upload SET --from-version VERSION --confirm SHA256 [--port PORT]',
  'glyph-verify EXPECTED READBACK',
  'factory-export --out NEW_DIRECTORY',
  'validate PROFILE', 'inspect PROFILE [--out DRAFT]',
  'simulate PROFILE --steps "RF1;RF1+LT3;LT3;-"',
  'test PROFILE TESTS', 'export DRAFT_OR_PROFILE --out PROFILE [--goals CHECKS]',
];
const plates = {'everything':1, 'fgc':2, 'split-fgc':3, 'platform-fighter':4};
const backends = {dinput:1, xinput:2, gamecube:3, switch:7};
const draftFormat = 'senscope-abi3-draft';

function optionsFor(command, args) {
  check(Object.hasOwn(commands, command), 'Unknown command. Run profile --help.');
  const {files, options} = commands[command];
  const parsed = parseArgs({args, tokens:true, allowPositionals:true,
    options:Object.fromEntries(options.map(name => [name, {type:'string'}]))});
  const flags = parsed.tokens.filter(t => t.kind === 'option');
  check(flags.length === Object.keys(parsed.values).length, 'Provide each option only once.');
  const count = parsed.positionals.length;
  if (files === null) check(count > 0 && count <= 30, 'Provide 1 to 30 profile files.');
  else if (files === 'optional') check(count <= 1, 'Provide at most one profile set.');
  else check(count === files, 'Expected ' + files + ' file argument(s). See --help.');
  for (const [key, value] of Object.entries(parsed.values)) check(value.trim(), 'Missing value for --' + key);
  if (command === 'create' || command === 'export') check(parsed.values.out, 'Choose a new file with --out.');
  if (command === 'finish') check(parsed.values.from && parsed.values.tests, 'Specify --from START.json and --tests TESTS.');
  return parsed;
}

async function create({name, plate = 'everything', backends:routes, recipe}, dataset, selections) {
  check(name, 'Provide a profile name with --name.');
  check(Object.hasOwn(plates, plate), 'Choose a plate from ' + Object.keys(plates).join(', '));
  const ids = routes === undefined ? newGlyphUltimateProfileDefaults.backends : routes.split(',').map(route => {
    check(Object.hasOwn(backends, route), 'Choose backends from ' + Object.keys(backends).join(', '));
    return backends[route];
  });
  // Resolve each requested slot independently, leaving the profile in normal
  // raw-byte form. Recipe text can never supply an executable or a file path.
  async function select(request, stick, label) {
    check(ids.includes(3), 'Solving recipe offsets requires a GameCube route.');
    fields(request, label);
    const input = {stick:stick === 'rightStick' ? 'right' : 'left', ...request};
    check(input.stick + 'Stick' === stick, label + ' has a mismatched stick.');
    check(request.rank !== undefined, label + ' needs an explicit rank. Use solve to compare alternatives.');
    const result = query(await dataset(input), input, 'solve', '1');
    const chosen = result.candidates[0];
    check(chosen, label + ' has no matching coordinate. Use compatibility to inspect the requested goals.');
    const {datasetId, setting, feasibleCount, optimalCount, maps} = result;
    selections.push({label, stick, setting, datasetId, feasibleCount, optimalCount,
      evidence:maps.map(({id,kind}) => ({id,kind})), chosen});
    return chosen.offset;
  }
  const source = await author(recipe ? await readJson(recipe,true) : {}, plates[plate], ids, select);
  return createAbi3GlyphProject({
    plate:plates[plate], settings:{name, rank:0, backends:ids}, source:JSON.stringify(source, null, 2) + '\n',
  });
}

function toDraft(project, guided = false) {
  const {native_source_text, ...metadata} = project;
  const source = abi3ProjectSource(project);
  if (!guided || !project.package_settings.backends.includes(3)) return {format:draftFormat, metadata, source};
  // Keep the original links out of the editable fields. The same guided editor
  // as Inputs restores their strengths and order, following reassigned L/R keys.
  return {format:draftFormat, metadata, source:abi3GuidedTriggerEditor(source).source, triggerContext:native_source_text};
}

async function load(data, allowDraft) {
  if (data?.format === draftFormat) {
    check(allowDraft, 'Export this draft to a portable profile first.');
    fields(data, 'Draft', ['format','metadata','source','triggerContext','baseProjectSha256']);
    fields(data.metadata, 'Draft metadata');
    fields(data.source, 'Draft source');
    check(!Object.hasOwn(data.metadata, 'native_source_text'), 'Put editable source in source only.');
    const edited = parseNativeAbi3Source(JSON.stringify(data.source));
    const gamecube = data.metadata.package_settings?.backends?.includes(3);
    let source = edited;
    if (Object.hasOwn(data, 'triggerContext')) {
      check(typeof data.triggerContext === 'string', 'Keep the original triggerContext from inspect.');
      const original = parseNativeAbi3Source(data.triggerContext);
      const guided = abi3GuidedTriggerEditor(original, {preserveDigitalOnly:data.metadata.authoring_origin === 'reconstructed'});
      source = isDeepStrictEqual(guided.source, edited) ? original : guided.apply(edited);
      if (!gamecube) source = abi3TriggerAuthoringSource(source);
    } else if (gamecube) {
      source = withAbi3GameCubeTriggers(edited);
    }
    return validateAbi3GlyphProject({...data.metadata, native_source_text:JSON.stringify(source, null, 2) + '\n'});
  }
  return validateAbi3GlyphProject(data);
}

// Check physical reachability independently of the wider native input space.
// Only preSocd signals use the remapped button. Groups still read held keys.
async function verify(profile) {
  const bytes = await exportAbi3GlyphProject(profile);
  const opened = await inspectPortableGlyphProject(bytes);
  check(opened.kind === 'abi3', 'Portable project rejected by the app importer.');
  const {project} = opened;
  const source = abi3ProjectSource(project);
  const inputs = checkAgentProject(project, source);
  const {compilation,nameStorage} = await compileAbi3WorkingProfile(project);
  const wrapper = Uint8Array.from(compilation.artifacts.wrapper);
  const decoded = await decodeAbi3Wrapper(wrapper, source.preprocessing);
  const rebuilt = await compileNativeAbi3(decoded);
  check(Buffer.from(wrapper).equals(rebuilt.wrapper), 'Decoded profile did not reproduce the original wrapper.');
  const {bodyBytes, remainingBodyBytes} = compilation.artifacts.report;
  const summary = {
    name:project.package_settings.name, plate:glyphPlateLabels[project.layout_plate],
    backends:project.package_settings.backends.map(describeGlyphBackend),
    nameStorage, bodyBytes, remainingBodyBytes, packageBytes:compilation.handoff.byteLength,
    packageSha256:compilation.handoff.sha256, wrapperRoundTrip:true,
  };
  return {project, bytes, source, decoded, inputs, summary, compilation, baseProjectSha256:compilation.identity.snapshotSha256};
}

export async function run([command, ...args], root) {
  if (!command || command === '--help' || command === 'help') return {
    usage, plates:Object.keys(plates), backends:Object.keys(backends), guide:'tools/profile/README.md',
  };
  const {values, positionals} = optionsFor(command,args);
  if (command === 'factory-export') return exportStarters(root, values.out, verify);
  if (Object.hasOwn(glyphCommands,command)) return runGlyph(command,positionals[0],values,root);
  if (Object.hasOwn(setCommands,command)) return runSet(command,positionals,values);
  const [input,tests]=positionals;
  const data = input ? await readJson(input,Object.hasOwn(searches, command)) : undefined;
  const dataset = gameData(root);
  if (Object.hasOwn(searches, command)) {
    if (command !== 'goals') fields(data, command);
    const result = command === 'goals' ? catalog(await dataset(values), values.search)
      : query(await dataset(data), data, command, values.limit);
    if (!values.out) return result;
    await writeFile(values.out, JSON.stringify({ok:true,...result}) + '\n', {flag:'wx', mode:0o600});
    return {file:values.out, kind:command, feasibleCount:result.feasibleCount};
  }
  const selections = [];
  const checked = await verify(command === 'create' ? await create(values, dataset, selections) : await load(data, ['export','finish','verify-goals'].includes(command)));
  const {project, source, summary, bytes, inputs} = checked;
  if (command === 'explain') {
    if (!values.out) return {...summary,...explain(project)};
    await writeFile(values.out,playerGuide(project),{flag:'wx',mode:0o600});
    return {...summary,file:values.out,kind:'guide'};
  }
  if (command === 'verify-goals') return {...summary,...await verifyGoals(checked, await readJson(tests,true), dataset)};
  if (command === 'finish') {
    const start = await verify(await load(await readJson(values.from), false));
    check(data.format === draftFormat && data.baseProjectSha256 === start.baseProjectSha256,
      'The starting profile has changed. Inspect the current handoff again before editing.');
    requireSameAgentProfile(start.project, project);
    check(data.triggerContext === (start.project.package_settings.backends.includes(3) ? start.project.native_source_text : undefined),
      'Keep the original triggerContext from inspect so GameCube trigger behavior is preserved.');
    const passed = testScenarios(checked, await readJson(values.tests));
    const gameplay = values.goals ? await verifyGoals(checked, await readJson(values.goals,true), dataset) : undefined;
    const file = agentResultName(values.from);
    await writeFile(file, bytes, {flag:'wx', mode:0o600});
    return {...summary, ...passed, gameplay, file, kind:'project'};
  }
  if (values.out) {
    const gameplay = values.goals ? await verifyGoals(checked, await readJson(values.goals,true), dataset) : undefined;
    const output = command === 'inspect' ? JSON.stringify({...toDraft(project, true), baseProjectSha256:checked.baseProjectSha256}, null, 2) + '\n' : bytes;
    await writeFile(values.out, output, {flag:'wx', mode:0o600});
    return {...summary, gameplay, selections:selections.length ? selections : undefined, file:values.out, kind:command === 'inspect' ? 'draft' : 'project'};
  }
  if (command === 'inspect') return {
    ...summary, inputs,
    layers:abi3LayoutPredicates(source).map(row => abi3LayerName(row.name)),
    modifiers:Object.keys(source.assets).map(key => ({key, label:abi3ModifierName(source,key)})),
    ...toDraft(project),
  };
  if (command === 'simulate') return {...summary, frames:simulate(checked, holds(values.steps))};
  if (command === 'test') return {...summary, ...testScenarios(checked, await readJson(tests))};
  return summary;
}
