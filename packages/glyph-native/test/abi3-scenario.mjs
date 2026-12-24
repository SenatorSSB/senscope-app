import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createAbi3ScenarioEvaluator, evaluateAbi3Scenario} from '../dist/abi3Scenario.js';

const fixture = file => readFile(new URL('./fixtures/abi3/'+file,import.meta.url));
const json = async file => JSON.parse(await fixture(file));
const corpus = JSON.parse(gunzipSync(await fixture('semantics.json.gz')));
assert.equal(corpus.length,50);
let count = 0;
for (const {label,source,frames} of corpus) {
  const evaluator = createAbi3ScenarioEvaluator(source);
  for (const [i,{held,...expected}] of frames.entries()) {
    assert.deepEqual(evaluator.step(held).outputs, expected, label+' frame '+i);
    count++;
  }
}
assert.equal(count,14368);
for (const stem of ['last','nr','multi','fixed','sparse']) {
  const source = await json(stem+'.json');
  const expected = await json(stem+'.trace.json');
  const actual = evaluateAbi3Scenario(source,expected.map(row=>row.held));
  for (const [i,{held,...outputs}] of expected.entries()) assert.deepEqual(actual[i].outputs,outputs,stem+' frame '+i);
}

const sparse = await json('sparse.json');
for (const [held,slot,point] of [
  [['LF1','LF5','RT5','RF3'],9,[161,165]],
  [['LF3','RT5','RF3'],7,[95,165]],
  [['RT5','RF3'],8,[128,165]],
  [['LF1','RF3'],6,[161,128]],
  [['LF3','RT2','RF3'],1,[95,91]],
]) {
  const [frame] = evaluateAbi3Scenario(sparse,[held]);
  assert.deepEqual(frame.winners.rightStick,{asset:'Mixed',priority:15,kind:'map',slot,when:'true',modifiers:['Mix'],
    xSource:'lsX',ySource:'rsY',raw:point,miniscreen:point.map(byte=>byte-128)});
}
const [layers] = evaluateAbi3Scenario(sparse,[['RF1','RF3','RF4']]);
assert.deepEqual(layers.activeRoles,['Low','Mix','Dual']);
assert.equal(layers.winners.leftStick.priority,1);
assert.equal(layers.winners.rightStick.priority,5);

const nr = await json('nr.json');
const frames = evaluateAbi3Scenario(nr,[
  {press:['RF1','LT3']},{press:['LF3']},{press:['RF2'],release:['RF1']},{release:['LF3']},{},{release:['RF2']},{press:['RF2']},
]);
assert.deepEqual(frames[0].selectedBundles[0],{physical:'RF1',predicate:'Layer',priority:1,
  bundle:{directions:['leftStickRight'],digital:[],modifier:null}});
assert.deepEqual(frames[1].axes[0].locked,['leftStickRight']);
assert.deepEqual(frames[2].risingDirections,[]);
assert.deepEqual(frames[2].fallingDirections,[]);
assert.equal(frames[3].axes[0].sign,0);
assert.deepEqual(frames[4].pressed,[]);
assert.deepEqual(frames[4].released,[]);
assert.deepEqual(frames[5].axes[0].locked,[]);
assert.equal(frames[6].axes[0].sign,1);
assert.throws(()=>evaluateAbi3Scenario(nr,[{release:['LF1']}]),/release/);

// Synthetic five-key row. Each exact active chord selects an LS effect after SOCD;
// baseline LS/RS, ordinary output and analog trigger inputs stay held throughout.
const keys=['LF8','LF9','LF10','LF11','LF12'];
const heldBase=['LF1','LF5','RT5','RF3','RF6'];
const patterns = {
  NorthWest:[47,191],SouthEast:[199,55],SouthWest:[43,61],NorthEast:[205,183],Center:[128,128],
};
for (const [name,point] of Object.entries(patterns)) sparse.assets[name]=[point];
sparse.groups.push({physical:'RF6',base:{directions:[],digital:['buttonY'],modifier:null},overrides:[]});
sparse.triggers.push({target:'triggerL',priority:10,when:'original:RF6',value:140});
for (let bits=1;bits<32;bits++) {
  const selected=keys.filter((_,i)=>Boolean(bits & 1<<i));
  const maskName='Chord'+bits;
  // Split required presses between two predicates if the chord exceeds the 2-term all limit.
  let required=selected.map(id=>'original:'+id);
  for (let i=0;required.length>2;i++) {
    const name=maskName+'And'+i;
    sparse.predicates.push({name,all:required.splice(0,2),any:[],none:[]});
    required.unshift('condition:'+name);
  }
  sparse.predicates.push({name:maskName,all:required,any:[],none:keys.filter(id=>!selected.includes(id)).map(id=>'original:'+id)});
  const first=keys.indexOf(selected[0]);
  const adjacent=selected.length===2 && keys.indexOf(selected[1])===first+1;
  const asset=selected.length===1 ? (first%2 ? 'SouthEast':'NorthWest')
    : adjacent ? (first%2?'NorthEast':'SouthWest') : 'Center';
  // Distinct conditional priorities, ahead of the sparse profile's always-present fallback.
  sparse.effects.push({target:'leftStick',priority:30+bits,when:'condition:'+maskName,modifiers:[],asset,xSource:'neutralX',ySource:'neutralY'});
}
const expectedNames = [
  null,'NorthWest','SouthEast','SouthWest','NorthWest','Center','NorthEast','Center',
  'SouthEast','Center','Center','Center','SouthWest','Center','Center','Center',
  'NorthWest','Center','Center','Center','Center','Center','Center','Center',
  'NorthEast','Center','Center','Center','Center','Center','Center','Center',
];
const mash=createAbi3ScenarioEvaluator(sparse);
for (let bits=0;bits<32;bits++) {
  const frame=mash.step([...heldBase,...keys.filter((_,i)=>Boolean(bits & 1<<i))]);
  const expected=expectedNames[bits];
  assert.deepEqual(frame.outputs.ls,expected ? patterns[expected]:[228,28], 'mashing row mask '+bits);
  if (expected) assert.equal(frame.winners.leftStick.kind,'fixed');
  assert.deepEqual(frame.outputs.rs,[161,165]);
  assert.deepEqual(frame.buttons,['buttonY']);
  assert.deepEqual(frame.outputs.triggers,[140,0]);
  assert.deepEqual(mash.step(heldBase).outputs.ls,[228,28]);
}
// Synthetic six-input regression. Two physical verticals and the Layer-created Up
// still participate in Last while a later coordinate effect selects the Up row.
const conflict = await json('last.json');
conflict.axisPolicies.lsVertical = 'last';
conflict.predicates = [
  {name:'Stance',all:['original:RF9','original:RF10'],any:[],none:[]},
  {name:'Layer',all:['condition:Stance','original:RF6'],any:[],none:[]},
  {name:'BothVerticals',all:['original:LF2','original:LF5'],any:[],none:[]},
  {name:'Chord',all:['condition:BothVerticals','original:RT1'],any:[],none:[]},
  {name:'ForceRow',all:['condition:Chord','condition:Layer'],any:[],none:[]},
];
conflict.groups = [
  {physical:'LF2',base:{directions:['leftStickUp'],digital:[],modifier:null},overrides:[]},
  {physical:'LF5',base:{directions:['leftStickDown'],digital:[],modifier:null},overrides:[]},
  {physical:'RT1',base:{directions:[],digital:[],modifier:null},overrides:[
    {priority:1,predicate:'Layer',bundle:{directions:['leftStickUp'],digital:[],modifier:null}}]},
];
conflict.assets.UpRow=Array.from({length:9},(_,i)=>[[44,128,212][i%3],205]);
conflict.effects.push({target:'leftStick',priority:2,when:'condition:ForceRow',modifiers:[],
  asset:'UpRow',xSource:'lsX',ySource:'neutralY'});
for (const [first,second,expectedSign] of [['LF2','LF5',-1],['LF5','LF2',1]]) {
  const sixKeys=['RF6','RT1','RF9','RF10'];
  const steps=evaluateAbi3Scenario(conflict,[{press:[first]},{press:[second]},{press:sixKeys}]);
  const final=steps.at(-1);
  assert.equal(final.held.length,6);
  assert.deepEqual(final.winners.leftStick.miniscreen,[0,77]);
  assert.equal(final.axes[0].sign,0);
  assert.equal(final.axes[1].sign,expectedSign);
  assert.equal(final.winners.leftStick.asset,'UpRow');
}
console.log('ABI3 scenario: 14,368 pinned oracle frames, five named target-checked traces, mixed selectors, alias/NR history, 32 synthetic mashing masks and release, and both six-key conflict orders.');
