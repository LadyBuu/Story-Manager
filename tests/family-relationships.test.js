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
test('opening the family tree clears character selection so the tree panel stays visible on mobile',()=>{\n  const match=source.match(/'char-tree-toggle':function\\(\\)\\{([^}]*)\\}/);\n  assert.ok(match,'char-tree-toggle action must exist');\n  assert.match(match[1],/S\\.charTree=!S\\.charTree/);\n  assert.match(match[1],/S\\.sel=null/);\n  assert.ok(match[1].indexOf('S.sel=null')>match[1].indexOf('S.charTree=!S.charTree'),'selection must be cleared after toggling the tree on or off');\n});\nconsole.log('\n'+passed+' family relationship tests passed.');
