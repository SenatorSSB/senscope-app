import {it,expect} from 'vitest';
import {compileNativeAbi3,decodeAbi3Wrapper} from '@senscope/glyph-native';
import {createAbi3GlyphProject} from '@senscope/glyph-project';
import {ultimateStarter} from './ultimateStarter';
import {hasNameIndex,nameLabels,recoverNames} from './abi3Names';

it('restores names through sorted and deduplicated wire tables and checks wrapper binding',async()=>{
  const s=ultimateStarter(1,true);
  s.assets.Walk=s.assets.BaseLeft!;
  s.assets.Tilt=s.assets.BaseLeft!;
  s.modifiers=['Mode','X1'];
  s.groups[0]!.base.modifier='Mode';
  s.predicates=[{name:'Layout_1_U2hpZnQ',all:['original:RF8'],any:[],none:[]},
    {name:'Second',all:['condition:Layout_1_U2hpZnQ'],any:[],none:[]}];
  s.groups[1]!.overrides=[{priority:0,predicate:'Layout_1_U2hpZnQ',bundle:{modifier:'X1',digital:[],directions:[]}}];
  for (const [priority,asset] of ['Walk','Tilt'].entries()) s.effects.unshift({...s.effects.at(-2)!,asset,
    priority,when:'condition:Second',modifiers:['X1'],excludeModifiers:['Mode']});
  const project=await createAbi3GlyphProject({plate:1,settings:{name:'Walk',rank:0,backends:[2]},source:JSON.stringify(s)});
  const {wrapper,report}=await compileNativeAbi3(s);
  const wire=await decodeAbi3Wrapper(wrapper,s.preprocessing);
  const hash=report.wrapperSha256;
  const {labels}=nameLabels(project,s,wire,hash);
  expect(hasNameIndex(labels)).toBe(true);
  const restored=await recoverNames(wire,labels,hash);
  expect(restored?.effects.filter(e=>e.priority<2).map(e=>e.asset)).toEqual(['Walk','Tilt']);
  expect(restored?.modifiers).toEqual(s.modifiers);
  expect(restored?.predicates).toEqual(s.predicates);
  expect(restored?.groups.find(g=>g.overrides.length)?.overrides[0]?.predicate).toBe('Layout_1_U2hpZnQ');
  expect(await recoverNames(wire,labels,'0'.repeat(64))).toBeUndefined();
  expect(await recoverNames(wire,labels.slice(0,-1),hash)).toBeUndefined();
  const foreign=[{slot:0,displayName:'SS3.1:custom'}];
  expect(nameLabels({...project,stored_labels:foreign},s,wire,hash).labels).toEqual(foreign);
  for (let i=0;i<20;i++) s.assets['ExtraTableAlias'+i]=s.assets.Walk!;
  expect(nameLabels(project,s,wire,hash).status).toBe('project-only');
});
