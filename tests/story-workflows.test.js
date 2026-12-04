#!/usr/bin/env node
'use strict';
// Run from the repository root: node tests/story-workflows.test.js
// Pure app functions run in an isolated VM. External services are contract-checked,
// not falsely represented as live OneDrive or GitHub integration tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => !/\bsrc\s*=/.test(m[1])).map(m => m[2]).filter(s => s.trim());
assert.equal(scripts.length, 1, 'main app should have one inline application script');
const source = scripts[0];

function declaration(name) {
  const re = new RegExp('\\bfunction\\s+' + name + '\\s*\\(');
  const match = re.exec(source);
  assert.ok(match, 'Missing app function: ' + name);
  const start = match.index, open = source.indexOf('{', re.lastIndex);
  let depth = 0, quote = '', lineComment = false, blockComment = false, escape = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i], n = source[i + 1];
    if (lineComment) { if (c === '\n') lineComment = false; continue; }
    if (blockComment) { if (c === '*' && n === '/') { blockComment = false; i++; } continue; }
    if (quote) {
      if (escape) { escape = false; continue; }
      if (c === '\\') { escape = true; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '/' && n === '/') { lineComment = true; i++; continue; }
    if (c === '/' && n === '*') { blockComment = true; i++; continue; }
    if (c === '"' || c === "'" || c === String.fromCharCode(96)) { quote = c; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('Unclosed function: ' + name);
}
function sandbox(names, stubs) {
  const context = Object.assign({
    uid: (() => { let n = 0; return () => 'generated-' + (++n); })(),
    save: () => {}, sortBy: (items, key) => items.slice().sort((a,b) => (a[key]||0)-(b[key]||0)),
    eff: () => [], inOrder: () => true, routeOf: x => x.routeId || '',
    byId: () => null, autoKey: value => value == null ? null : Number(value),
    S: { pid: 'p1' }, P: () => []
  }, stubs || {});
  vm.createContext(context);
  vm.runInContext(names.map(declaration).join('\n'), context);
  return context;
}
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); }
  catch (error) { console.error('✗ ' + name + '\n' + error.stack); process.exitCode = 1; }
}

test('chapter extraction excludes title pages, moved, missing and trashed headings', () => {
  const c = sandbox(['chapLvl','ensureHeads','liveH','chapters'], { proj: () => ({ chapterLevel: 2 }) });
  const doc = { headings: [
    {id:'title',level:2,titlePage:true},{id:'one',level:2,title:'One'},
    {id:'sub',level:3,title:'Subchapter'},{id:'moved',level:2,moved:{to:'other'}},
    {id:'missing',level:2,missing:true},{id:'trash',level:2,variant:'trashed'}
  ]};
  assert.deepEqual(Array.from(c.chapters(doc), x => x.id), ['one']);
});
test('chapter-level arc assignment overrides the document default', () => {
  const c = sandbox(['chapArc']);
  assert.equal(c.chapArc({arcId:'arc-a'}, {arcId:'arc-b'}), 'arc-b');
  assert.equal(c.chapArc({arcId:'arc-a'}, {}), 'arc-a');
});
test('legacy passage pages merge into the preceding title page', () => {
  const c = sandbox(['arcNormalizePages']);
  const arc = {id:'a',name:'First Arc',pages:[
    {id:'t',kind:'title',title:'Arc One',text:'Opening'},
    {id:'p',kind:'passage',title:'A passage',text:'The passage text'}
  ]};
  const pages = c.arcNormalizePages(arc);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].kind, 'title');
  assert.equal(pages[0].text, 'Opening\n\nA passage\n\nThe passage text');
  assert.equal(arc.pages[0].id, 't');
});
test('arc front matter and after-matter are inserted around their chapters', () => {
  const arc = {id:'a',name:'Arc One',order:1,pages:[
    {id:'front',kind:'title',title:'Arc One',position:'before'},
    {id:'after',kind:'image',title:'Afterword illustration',position:'after',image:{id:'img-1',name:'after.png'}}
  ]};
  const doc = {id:'d',title:'Draft',arcId:'a',order:1,headings:[]};
  const one = {id:'h1',level:2,title:'Chapter One'}, two = {id:'h2',level:2,title:'Chapter Two'};
  const c = sandbox(['arcNormalizePages','rdAttachPages','chapArc'], {
    eff: () => [arc], routeOf: () => 'r', sortBy: items => items.slice(), inOrder: () => true
  });
  const out = c.rdAttachPages([{d:doc,h:one},{d:doc,h:two}]);
  assert.deepEqual(Array.from(out, x => x.arcPage ? x.arcPage.id : x.h.id), ['front','h1','after','h2']);
});
test('date sorting keeps an after-page attached to the chapter before it', () => {
  const c = sandbox(['arcExportOrder'], {
    autoKey: value => ({'1 Jan 2024':20240101,'2 Jan 2024':20240102}[value] || null)
  });
  const ch1 = {d:{id:'d'},h:{id:'later',storyDate:'2 Jan 2024'}};
  const ch2 = {d:{id:'d'},h:{id:'earlier',storyDate:'1 Jan 2024'}};
  const front = {arcPage:{id:'front',position:'before'}}, after = {arcPage:{id:'after',position:'after'}};
  const out = c.arcExportOrder([front,ch1,after,ch2],'date');
  assert.deepEqual(Array.from(out, x => x.arcPage ? x.arcPage.id : x.h.id), ['earlier','front','later','after']);
});
test('document-order export leaves page and chapter order untouched', () => {
  const c = sandbox(['arcExportOrder']);
  const items = [{arcPage:{id:'front'}},{d:{id:'d'},h:{id:'one'}},{arcPage:{id:'after'}},{d:{id:'d'},h:{id:'two'}}];
  assert.deepEqual(Array.from(c.arcExportOrder(items,'doc'), x => x.arcPage ? x.arcPage.id : x.h.id), ['front','one','after','two']);
});
test('arc Markdown export retains title, passage and illustration representations', () => {
  assert.match(source, /if\(p\.kind==='title'\)[\s\S]*?var passage=p\.text\|\|p\.passage\|\|p\.body\|\|p\.content/);
  assert.match(source, /else if\(p\.kind==='image'\)[\s\S]*?> Illustration:/);
  assert.match(source, /var path='arcs\/'\+slug\+'\.md'/);
  assert.match(source, /await ghCommit\(\[\{path:path,content:content\}\]/);
});
test('whole-arc Word export builds one document and supports extracted-chapter marking', () => {
  assert.match(source, /async function arcExportRunNow\(id\)/);
  assert.match(source, /await buildDocx\(out\)/);
  assert.match(source, /if\(mark\)\{withBulk/);
  assert.match(source, /moved=\{to:nd\.id,name:fname,at:ts\}/);
});
test('Word anchor writer exposes bookmark, subtitle and heading-renaming choices', () => {
  assert.match(source, /function swModal\(\)/);
  assert.match(source, /Invisible anchors/);
  assert.match(source, /Story date as a subtitle/);
  assert.match(source, /Rename headings in Word/);
  assert.match(source, /data-act="sw-go"/);
  assert.match(source, /async function swRun\(/);
});
test('GitHub Markdown export writes a stable arc path through the commit helper', () => {
  assert.match(source, /async function arcExportMarkdownRun\(id,chosenName,order\)/);
  assert.match(source, /var path='arcs\/'\+slug\+'\.md'/);
  assert.match(source, /async function ghCommit\(files,message\)/);
  assert.match(source, /ghCall\(tok,'PUT',base\+'\/contents\/'\+f\.path/);
});
test('local backup serialisation includes every collection and restores missing arrays', () => {
  const c = sandbox(['cacheLocal','loadLocal'], {
    COLLS: ['projects','documents','arcs'],
    S: {projects:[{id:'p'}],documents:[{id:'d'}],arcs:[]},
    localStorage: {value:'',setItem(k,v){this.value=v;},getItem(){return this.value;}}
  });
  c.cacheLocal();
  const saved = JSON.parse(c.localStorage.value);
  assert.equal(saved.documents[0].id, 'd');
  c.S = {projects:[],documents:[],arcs:[]};
  c.loadLocal();
  assert.equal(c.S.projects[0].id, 'p');
  assert.equal(c.S.documents[0].id, 'd');
  assert.deepEqual(Array.from(c.S.arcs), []);
});
test('both app documents still parse and load the shared calendar engines', () => {
  for (const file of ['index.html','calendar.html']) {
    const text = fs.readFileSync(file,'utf8');
    assert.match(text,/calendar-engine\.js/); assert.match(text,/holiday-engine\.js/);
    const inline = [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(m => !/\bsrc\s*=/.test(m[1])).map(m => m[2]).filter(x => x.trim());
    assert.equal(inline.length,1,file);
    new vm.Script(inline[0],{filename:file+' inline application script'});
  }
});
console.log('\n' + passed + ' story workflow regression tests passed.');
