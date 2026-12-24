import {abi3AssignmentDescription} from '../../apps/web/src/workspaces/abi3InputRules.ts';
import {axisName} from '../../apps/web/src/workspaces/abi3HoldRules.ts';
import {agentResultName} from '../../apps/web/src/builder/agentProject.ts';
import {compileAbi3WorkingProfile} from '../../apps/web/src/builder/compileGlyphPackage.ts';
import {readFile,writeFile} from 'node:fs/promises';
import {checkSetReturn,readSetJson,setChanges,setDigest,setFormat,setInventory,setRoutes,validateSet} from '../../apps/web/src/builder/abi3Set.ts';
import {abi3LayerName,abi3ModifierName,abi3RoleName} from '../../apps/web/src/workspaces/abi3VisualModel.ts';
import {abi3ProjectSource,exportAbi3GlyphProject} from '@senscope/glyph-project';
import {check,readJson} from './inputs.mjs';

export const setCommands = {
  'set-create':{files:null,options:['out','defaults']},
  'set-inspect':{files:1,options:[]},
  'set-validate':{files:1,options:[]},
  'set-extract':{files:1,options:['slot','out']},
  'set-edit':{files:1,options:['order','defaults','out','replace','copy-over','profile','append','remove']},
  'set-compare':{files:2,options:[]},
  'set-finish':{files:1,options:['from']},
  'glyph-verify':{files:2,options:[]},
  'glyph-plan':{files:2,options:[]},
};

export function explain(project) {
  const s=abi3ProjectSource(project);
  const label=key=>abi3RoleName(s,key);
  const condition=name=>/^HoldPart_/.test(name)?'Hold rule '+(1+s.predicates.findIndex(p=>p.name===name)):abi3LayerName(name);
  const signal=x=>x.startsWith('condition:')?condition(x.slice(10)):x.replace(/^original:/,'');
  const bundle=b=>[...b.digital,...b.directions,...(b.modifier?[label(b.modifier)]:[])];
  return {name:project.package_settings.name,axes:s.axisPolicies,
    buttons:s.groups.map(g=>({button:g.physical,base:bundle(g.base),replacements:g.overrides.map(r=>({
      layer:condition(r.predicate),priority:r.priority,outputs:bundle(r.bundle)}))})),
    conditions:s.predicates.map(p=>({name:condition(p.name),holdAll:p.all.map(signal),holdAny:p.any.map(signal),release:p.none.map(signal)})),
    stickRules:s.effects.map(e=>({...e,when:signal(e.when),modifiers:e.modifiers.map(label),
      excludeModifiers:e.excludeModifiers?.map(label),asset:abi3ModifierName(s,e.asset)})),
    triggers:s.triggers.map(t=>({...t,when:signal(t.when)})),gates:Object.fromEntries(Object.entries(s.gates).map(([k,v])=>[k,signal(v)])),
    dpad:s.dpad,remaps:s.preprocessing.remaps};
}

const write=(file,bytes)=>writeFile(file,bytes,{flag:'wx',mode:0o600});
const load=async path=>validateSet(readSetJson(await readFile(path)),true);
const empty={format:setFormat,version:1,profiles:[],defaults:{}};
function slot(profiles,value) {
  check(/^[1-9]\d*$/.test(value) && profiles[Number(value)-1],'Choose an existing slot starting from 1.');
  return profiles[Number(value)-1];
}

// A fresh export assigns new project IDs. Compare the actual managed package
// for each position, including authoring labels, at the observed display rank.
async function verifyReadback(expected, observed) {
  check(expected.profiles.length === observed.profiles.length, 'Different slot count. Compare the complete expected set with the fresh export.');
  const slots = [];
  for (const [index, profile] of expected.profiles.entries()) {
    const saved = observed.profiles[index];
    const package_settings = {...profile.package_settings, rank:saved.package_settings.rank};
    const planned = await compileAbi3WorkingProfile({...profile,package_settings});
    const actual = await compileAbi3WorkingProfile(saved);
    const hash = actual.compilation.handoff.sha256;
    check(planned.compilation.handoff.sha256 === hash, 'Slot '+(index+1)+' differs from '+profile.package_settings.name+'. Check the saved set in Senscope.');
    slots.push({slot:index+1, name:package_settings.name, packageSha256:hash});
  }
  const {defaults} = setInventory(expected);
  for (const {mode,slot} of defaults) {
    check(observed.defaults[mode] === observed.profiles[slot-1].project_id, 'Different saved default for '+mode+'.');
  }
  for (const mode of Object.keys(observed.defaults)) {
    check(Object.hasOwn(expected.defaults,mode),'Unexpected saved default for '+mode+'.');
  }
  return {status:'matched',source:'exported files',slots,defaults};
}

export async function runSet(command,paths,v) {
  const creating=command==='set-create';
  const start=creating?empty:await load(paths[0]);
  let set=start;
  if (command==='glyph-verify') return verifyReadback(start,await load(paths[1]));
  if (command==='set-finish') {
    check(v.from && set.profiles.length, 'Choose a nonempty result and specify --from START.json.');
    const original = await load(v.from);
    checkSetReturn(original,set);
    const file = agentResultName(v.from);
    const digest = await setDigest(set);
    await write(file,JSON.stringify(set));
    return {file,digest,...setChanges(original,set)};
  }
  if (command==='set-extract') {
    check(v.out,'Choose a new file with --out.');
    await write(v.out,await exportAbi3GlyphProject(slot(start.profiles,v.slot)));
    return {file:v.out};
  }
  if (creating || command==='set-edit') {
    check(v.out,'Choose a new file with --out.');
    let profiles=creating?await Promise.all(paths.map(p=>readJson(p))):[...start.profiles];
    const copy=v['copy-over'];
    const target=v.replace ?? copy;
    if (v.remove) {
      check(!target && !v.profile && !v.order && !v.append, 'Remove slots in a separate edit before replacing, appending or reordering.');
      const removed = v.remove.split(',').map(n=>slot(profiles,n));
      check(removed.length===new Set(removed).size,'List each removed slot only once.');
      profiles=profiles.filter(project=>!removed.includes(project));
    }
    if (target || v.profile) {
      check(target && v.profile && !(v.replace && copy),'Choose either --replace SLOT or --copy-over SLOT with --profile FILE.');
      const current=slot(profiles,target), next=await readJson(v.profile);
      if (copy) {
        // Explicitly copy a complete, validated backup onto the selected slot.
        // Match only the slot the player selected, never a similar name.
        const checked=await validateSet({...empty,profiles:[next]});
        const profile=checked.profiles[0];
        profiles[Number(target)-1]={...profile,project_id:current.project_id,
          package_settings:{...profile.package_settings,rank:current.package_settings.rank}};
      } else {
        check(current.project_id===next.project_id,'Project IDs differ. Extract and edit the slot first, or explicitly copy a backup with --copy-over SLOT.');
        profiles[Number(target)-1]=next;
      }
    }
    if (v.append) profiles.push(await readJson(v.append));
    if (v.order) {
      const order=v.order.split(',');
      check(order.length===profiles.length,'List every slot once.');
      profiles=order.map(n=>slot(profiles,n));
    }
    const defaults={...start.defaults},seen=new Set();
    if (v.remove) for (const [mode,id] of Object.entries(defaults)) {
      if (!profiles.some(project=>project.project_id===id)) delete defaults[mode];
    }
    if (v.defaults) for (const pair of v.defaults.split(',')) {
      const [mode,n]=pair.split('=');
      check(/^[a-z]+=(?:[1-9]\d*|none)$/.test(pair) && Object.hasOwn(setRoutes,mode) && !seen.has(mode),'Use each mode once, for example gamecube=1,switch=2.');
      seen.add(mode);
      if (n==='none') delete defaults[mode];
      else defaults[mode]=slot(profiles,n).project_id;
    }
    set=await validateSet({...start,profiles,defaults});
    await write(v.out,JSON.stringify(set));
  }
  if (paths.length===2 && !creating) set=await load(paths[1]);
  const digest=await setDigest(set);
  if (['set-compare','set-edit','glyph-plan'].includes(command)) {
    const {rows,defaults}=setChanges(start,set);
    const removed=setInventory(start).rows.filter(row=>!rows.some(r=>r.projectId===row.projectId));
    const clearedDefaults=Object.keys(start.defaults).filter(mode=>!Object.hasOwn(set.defaults,mode));
    return {file:v.out,digest,rows,defaults,removed,clearedDefaults};
  }
  return {file:v.out,digest,...setInventory(set),
    profiles:command==='set-inspect'?set.profiles.map(explain):undefined};
}

// Plain text so player-defined labels never become active Markdown or HTML.
export function playerGuide(project) {
  const s=abi3ProjectSource(project);
  const names=Object.fromEntries(s.modifiers.map(key=>[key,abi3RoleName(s,key)]));
  const assignment=b=>abi3AssignmentDescription(b,project.package_settings.backends,names)||'No direct output';
  const info=explain(project);
  const lines=[info.name,'','Button assignments','Read each line from the physical button to its output.'];
  for (const group of s.groups) {
    lines.push(group.physical+' → '+assignment(group.base));
    for (const row of [...group.overrides].sort((a,b)=>a.priority-b.priority))
      lines.push('  In '+abi3LayerName(row.predicate)+' → '+assignment(row.bundle)+' (priority '+row.priority+')');
  }
  if (info.conditions.length) lines.push('','Hold conditions','Release a required hold to end that condition. Another matching assignment can take over.');
  const simple=new Map();
  for (const c of info.conditions) {
    const terms=[c.holdAll.length?'hold '+c.holdAll.join(' + '):'',
      c.holdAny.length?(c.holdAny.length===1?'hold ':'at least one of ')+c.holdAny.join(', '):'',
      c.release.length?'none of '+c.release.join(', '):''];
    const text=terms.filter(Boolean).join(' · ')||'Always';
    if (/^Hold rule /.test(c.name)) simple.set(c.name,text);
    lines.push(c.name+' → '+text);
  }
  for (const target of ['leftStick','rightStick']) {
    lines.push('',(target==='leftStick'?'Left':'Right')+' stick, in priority order',
      'The first matching rule sets the output. Try overlapping holds in Senscope to check the winner.');
    for (const r of info.stickRules.filter(r=>r.target===target).sort((a,b)=>a.priority-b.priority)) {
      const terms=[r.when==='true'?'':simple.get(r.when)??r.when,r.modifiers.join(' + '),
        r.excludeModifiers?.length?'without '+r.excludeModifiers.join(' or '):'',
        ...(r.requireAxes??[]).map(k=>axisName(k)+' held'),...(r.neutralAxes??[]).map(k=>axisName(k)+' centered'),
        r.skipWhenDpadBypass?'unless D-pad bypass is active':''];
      const effect=s.effects.find(e=>e.target===target && e.priority===r.priority);
      const points=s.assets[effect.asset];
      const lookup={lsX:'left horizontal',rsX:'right horizontal',neutralX:'centered horizontal',
        lsY:'left vertical',rsY:'right vertical',neutralY:'centered vertical'};
      const offset=points[0].map(v=>v-128);
      const fixed=offset.every(v=>v===0)?'Center stick':'Fixed offset ('+offset.join(', ')+')';
      const output=points.length!==1?r.asset+' (use '+lookup[r.xSource]+' and '+lookup[r.ySource]+')':
        /^Position_\d+$/.test(effect.asset)?fixed:r.asset+' · '+fixed;
      lines.push(r.priority+'  '+(terms.filter(Boolean).join(' · ')||'Otherwise')+' → '+output);
    }
  }
  lines.push('','Check remaps, analog triggers, D-pad routing and opposite directions in Controller.',
    'These are controller assignments. In-game actions depend on your game bindings and situation.');
  return lines.join('\n')+'\n';
}
