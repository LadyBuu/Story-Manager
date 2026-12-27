#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => !/\bsrc\s*=/.test(m[1])).map(m => m[2]).filter(s => s.trim());
assert.equal(scripts.length, 2, 'expected config and main application inline scripts');
const source = scripts[1];
function declaration(name) {
  const re = new RegExp('\\bfunction\\s+' + name + '\\s*\\(');
  const match = re.exec(source);
  assert.ok(match, 'Missing app function: ' + name);
  const start = match.index;
  const next = source.slice(start + 1).search(/\n(?:async )?function\s+/);
  assert.ok(next >= 0, 'Could not locate end of function: ' + name);
  return source.slice(start, start + 1 + next).trim();
}
function sandbox(names, stubs) {
  const context = Object.assign({
    uid: (() => { let n = 0; return () => 'edge-' + (++n); })(),
    save: () => {}, _n:0, edges:[], byId:()=>null, P:()=>[], S:{pid:'p1'},
    proj:()=>({name:'Test'}), storyReferenceYear:()=>null, characterAgeLabel:()=>''
  }, stubs || {});
  vm.createContext(context);
  vm.runInContext(names.map(declaration).join('\n'), context);
  return context;
}
let passed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name)}catch(e){console.error('✗ '+name+'\n'+e.stack);process.exitCode=1}}
test('legacy parent and child labels migrate to directional parent-child edges',()=>{
  const child={id:'p',rels:[{id:'r1',other:'c',label:'mother'}]};
  const parent={id:'c',rels:[]};
  const edges=[];
  const c=sandbox(['familyRelKind','familyRelEdge','ensureFamilyEdges'],{
    P:coll=>coll==='characters'?[child,parent]:edges,
    byId:(coll,id)=>coll==='characters'?(id==='p'?child:parent):null,
    mk:(coll,props)=>{const e=Object.assign({id:'new-edge',pid:'p1'},props);edges.push(e);return e;}
  });
  c.ensureFamilyEdges();
  assert.equal(edges.length,1);
  assert.equal(edges[0].parentId,'c');
  assert.equal(edges[0].childId,'p');
  assert.equal(edges[0].parentRole,'mother');
  assert.equal(edges[0].parentType,'unknown');
  c.ensureFamilyEdges();
  assert.equal(edges.length,1,'migration must be idempotent');
});
test('family-tree text reads parentage from familyEdges, not social rels',()=>{
  const chars=[{id:'p',name:'Parent',rels:[{other:'x',label:'friend'}]},{id:'c',name:'Child',rels:[]}];
  const edges=[{id:'e1',parentId:'p',childId:'c',parentRole:'mother'}];
  const c=sandbox(['familyRelKind','familyRelEdge','familyEdgesFor','familyTreeText'],{
    P:coll=>coll==='familyEdges'?edges:[],
    byId:(coll,id)=>coll==='characters'?chars.find(x=>x.id===id):null
  });
  const result=c.familyTreeText(chars,null);
  assert.match(result,/Parents: Parent/);
  assert.match(result,/Children: Child/);
  assert.doesNotMatch(result,/Spouses \/ partners: Parent/);
});
test('tapping a family-tree character keeps focus in the tree instead of opening the detail pane',()=>{
  const match=source.match(/'family-focus':function\(el\)\{([^}]*)\}/);
  assert.ok(match,'family-focus action must exist');
  assert.match(match[1],/S\.charTreeFocus=el\.dataset\.id/);
  assert.match(match[1],/S\.sel=null/);
  assert.doesNotMatch(match[1],/S\.sel=el\.dataset\.id/);
});
test('focused family-tree renderer has no orphaned shared-child branch reference',()=>{
  const renderer=declaration('familyTreeHtml');
  assert.doesNotMatch(renderer,/sharedChildGroups/,'the renderer must not reference an undeclared collection');
  assert.ok(renderer.includes('var childGroups={}'),'parent-child branches are built from the actual relationship graph');
});
test('family-tree taps use the original node when mobile pointerup is retargeted',()=>{
  assert.match(source,/pointerdown',function\(e\)[\s\S]*?pointerId:e\.pointerId/);
  assert.match(source,/pointerup',function\(e\)[\s\S]*?familyNodePress\.pointerId!==e\.pointerId[\s\S]*?press\.node\.__familyPointerHandled=true[\s\S]*?A\['family-focus'\]\(press\.node,e\)/);
  assert.doesNotMatch(source,/node!==press\.node/);
  assert.match(source,/if\(el\.__familyPointerHandled\)/);
  assert.match(source,/document\.addEventListener\('click',function\(e\)/);
});
test('long social relationship records cannot squeeze the remove control off-screen',()=>{
  const styles=fs.readFileSync('styles.css','utf8');
  assert.match(styles,/\.relrow>button\.nx\{flex:0 0 32px;width:32px;min-width:32px/);
  assert.match(styles,/\.relrow>input\.in\{flex:1 1 0;width:1%;min-width:0/);
  assert.match(styles,/\.relrow>button\.lkt\{flex:0 1 34%;max-width:34%/);
});

test('relationship rows keep the name left, input flexible, and save/remove controls right',()=>{
  const styles=fs.readFileSync('styles.css','utf8');
  assert.match(styles,/\.relrow>button\.lkt\{flex:0 1 34%/);
  assert.match(styles,/\.relrow>input\.in\{flex:1 1 0/);
  assert.match(styles,/\.relrow>button\.btn\{flex:0 0 auto;white-space:nowrap;margin-left:auto/);
  assert.match(styles,/\.relrow>button\.nx\{flex:0 0 32px/);
  assert.doesNotMatch(source,/Relationship label for [^\n]*max-width:180px/);
});
test('name history derives snapshot labels from selected name-part checkboxes',()=>{
  assert.match(source,/function nameHistoryDisplay\(p\)/);
  assert.match(source,/displayParts\.'\+x\[0\]/);
  assert.doesNotMatch(source,/nameHistoryField\(entry,'(?:from|to)','display','Display name'\)/);
  assert.match(source,/t\.type==='checkbox'\?t\.checked:t\.value/);
});


test('family tree uses all characters and is not replaced by an empty filtered-list state',()=>{
  assert.match(source,/if\(S\.charTree\)rows=familyTreeHtml\(P\('characters'\)\.slice\(\),S\.charTreeFocus\)/);
  assert.match(source,/if\(!list\.length&&!S\.charTree\)rows=/);
});
test('character profile does not expose direct name editing outside name history',()=>{
  const section=source.match(/function charSections\(c\)\{[\s\S]*?\n\}/);
  const card=source.match(/function charCard\(c\)\{[\s\S]*?\n\}/);
  assert.ok(section&&card);
  assert.doesNotMatch(section[0],/cf\(c,'(?:firstName|middleName|lastName|nickname|alias)'/);
  assert.doesNotMatch(section[0],/ccheck\(c,'displayParts\./);
  assert.doesNotMatch(card[0],/data-bind="characters:'\+c\.id\+':name/);
  assert.match(card[0],/data-act="name-history-open"/);
});
test('saving a current name updates the character and appends a before-and-after history record',()=>{
  assert.match(source,/'name-history-save-current':function\(el\)/);
  assert.match(source,/H\.append\(c\.nameHistory,\{id:uid\(\),from:old,to:next/);
  assert.match(source,/c\.firstName=next\.first;c\.middleName=next\.middle;c\.lastName=next\.last/);
  assert.match(source,/c\.displayParts=next\.displayParts;c\.name=label/);
  assert.match(source,/data-current-name-part/);
});

test('opening the family tree clears character selection so the tree panel stays visible on mobile',()=>{
  const match=source.match(/'char-tree-toggle':function\(\)\{([^}]*)\}/);
  assert.ok(match,'char-tree-toggle action must exist');
  assert.match(match[1],/S\.charTree=!S\.charTree/);
  assert.match(match[1],/S\.sel=null/);
  assert.ok(match[1].indexOf('S.sel=null')>match[1].indexOf('S.charTree=!S.charTree'),'selection must be cleared after toggling the tree on or off');
});
test('Hollow imports match stable source IDs and leave ambiguous names unselected',()=>{
  const existing=[{id:'local-1',name:'Renamed Character',extId:'h-1'},{id:'local-2',name:'Duplicate'},{id:'local-3',name:'Duplicate'}];
  const state={};
  const c=sandbox(['hollowSourceId','importHollow'],{
    S:state,proj:()=>true,P:()=>existing,
    hollowName:x=>x.name||[x.firstName,x.lastName].filter(Boolean).join(' '),
    renderModal:()=>{},toast:()=>{}
  });
  c.importHollow([{id:'h-1',firstName:'Old',lastName:'Name'},{id:'h-2',name:'Duplicate'},{id:'h-3',name:'New Character'}],[]);
  assert.equal(state.modal.rows[0].status,'matched-id');
  assert.equal(state.modal.rows[0].ex.id,'local-1');
  assert.equal(state.modal.rows[1].ambiguous,true);
  assert.equal(state.modal.rows[1].on,false);
  assert.equal(state.modal.rows[2].status,'new');
  assert.equal(state.modal.rows[2].on,true);
});
test('Hollow legacy parentIds become directional family edges without duplicate pairs',()=>{
  const state={};
  const c=sandbox(['hollowSourceId','importHollow'],{
    S:state,proj:()=>true,P:()=>[],
    hollowName:x=>x.name||[x.firstName,x.lastName].filter(Boolean).join(' '),
    renderModal:()=>{},toast:()=>{}
  });
  c.importHollow([
    {id:'h-parent',firstName:'Parent'},
    {id:'h-child',firstName:'Child',parentIds:['h-parent']}
  ],[{parentId:'h-parent',childId:'h-child'}]);
  assert.equal(state.modal.familyEdges.length,1);
  assert.equal(state.modal.familyEdges[0].parentId,'h-parent');
  assert.equal(state.modal.familyEdges[0].childId,'h-child');
});
test('Hollow partial updates omit absent fields and do not import legacy parentIds as character metadata',()=>{
  const c=sandbox(['hollowSourceId','mapHollow'],{
    HOL_KNOWN:['id','firstName','lastName','notes','portrait','externalIds'],
    hollowName:x=>[x.firstName,x.lastName].filter(Boolean).join(' '),
    normChar:x=>x
  });
  const mapped=c.mapHollow({id:'h-1',firstName:'Ada',lastName:'Lovelace',parentIds:['h-parent']},false);
  assert.equal(mapped.extId,'h-1');
  assert.equal(mapped.name,'Ada Lovelace');
  assert.equal('notes' in mapped,false);
  assert.equal('portrait' in mapped,false);
  assert.ok(!mapped._extra||!('parentIds' in mapped._extra));
});
test('centred family tree uses wider spacing and keeps partners in the shared generation layout',()=>{
  const renderer=declaration('familyTreeHtml');
  assert.match(renderer,/var step=190,gap=86/);
  assert.match(renderer,/Partner of/);
  assert.doesNotMatch(renderer,/IN-LAWS|family-inlaw-label|inlawLinks|inlawIds/);
});
test('blood filter highlights biological and legal adoption links without hiding other relatives',()=>{
  const renderer=declaration('familyTreeHtml');
  assert.match(renderer,/parentType!=='biological'&&e\.parentType!=='legal'/);
  assert.match(renderer,/bloodOnly&&!bloodMembers\[id\]/);
  assert.match(renderer,/family-blood-toggle/);
  assert.match(renderer,/family-blood-toggle':function\(\)\{S\.familyBloodOnly=!S\.familyBloodOnly/);
});
test('focused family tree remains capped at three generations above and below',()=>{
  const renderer=declaration('familyTreeHtml');
  assert.match(renderer,/if\(Math\.abs\(level\)>3\)return/);
  assert.match(renderer,/if\(Math\.abs\(childLevel\)<=3/);
});
console.log('\n'+passed+' family relationship tests passed.');
