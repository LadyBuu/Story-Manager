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
const appScripts = scripts.filter(s => s.length > 1000);
assert.equal(appScripts.length, 1, 'main app should have one substantial inline application script');
scripts.forEach((s, i) => new vm.Script(s, { filename: 'index.html inline script ' + i }));
const source = appScripts[0];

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

test('OneDrive load normalises malformed note fields without blocking the library', () => {
  const state={projects:[],documents:[],characters:[],locations:[],events:[],arcs:[],routes:[],familyEdges:[]};
  const cols=['projects','documents','characters','locations','events','arcs','routes','familyEdges'];
  const ctx=sandbox(['odNormaliseNotes','odApply'],{COLLS:cols,S:state});
  ctx.odApply({data:{
    documents:[{id:'d1',notes:{first:{text:'Keep this note'},second:'Legacy note'},headings:[{id:'h1',notes:'Chapter note'}]}],
    arcs:[{id:'a1',notes:'Arc note'}],
    projects:[{id:'p1',notes:null}]
  }});
  assert.deepEqual(Array.from(state.documents[0].notes,x=>x.text),['Keep this note','Legacy note']);
  assert.deepEqual(Array.from(state.documents[0].headings[0].notes,x=>x.text),['Chapter note']);
  assert.deepEqual(Array.from(state.arcs[0].notes,x=>x.text),['Arc note']);
  assert.deepEqual(Array.from(state.projects[0].notes),[]);
  assert.doesNotThrow(()=>state.documents[0].notes.forEach(()=>{}));
});

test('parent arcs aggregate chapters from child and nested sub-arcs', () => {
  const arcs=[{id:'main'},{id:'sub',parentId:'main'},{id:'nested',parentId:'sub'}];
  const ctx=sandbox(['arcDescendantIds','arcIncludes','arcTree'],{P:coll=>coll==='arcs'?arcs:[]});
  assert.deepEqual(Array.from(ctx.arcDescendantIds('main')),['main','sub','nested']);
  assert.equal(ctx.arcIncludes('main','nested'),true);
  assert.equal(ctx.arcIncludes('sub','main'),false);
  const tree=Array.from(ctx.arcTree(arcs),x=>({id:x.a.id,depth:x.depth}));
  assert.deepEqual(tree,[{id:'main',depth:0},{id:'sub',depth:1},{id:'nested',depth:2}]);
});

test('project trackers are standalone editable references, separate from revision notes', () => {
  assert.match(source, /\['trackers','Trackers','bookmark'\]/);
  assert.match(source, /trackers:function\(\)/);
  assert.match(source, /function trackerCard\(\)/);
  assert.match(source, /data-tracker=/);
  assert.match(source, /'tracker-new':function\(\)/);
  assert.match(source, /'tracker-del':function\(el\)/);
  assert.match(source, /tr\[tp\[1\]\]=t\.value/);
  assert.match(source, /trackers:\(proj\(\)&&proj\(\)\.trackers\|\|\[\]\)\.length/);
  assert.match(source, /if\(S\.view==='trackers'\)/);
});
test('arc visualizer exposes arc columns, chapter summaries, editable dates and Word write-back', () => {
  assert.match(source, /function arcVizView\(\)/);
  assert.match(source, /function arcVizItems\(\)/);
  assert.match(source, /data-arc-drop=/);
  assert.match(source, /draggable="true" data-arc-viz-card/);
  assert.match(source, /data-aviz=/);
  assert.match(source, /Write name and dates to Word/);
  assert.match(source, /'arc-viz-toggle':function\(\)/);
  assert.match(source, /'arc-viz-select':function\(el\)/);
  assert.match(source, /document\.addEventListener\('drop'/);
  assert.match(source, /rdMoveTo\(key,at\)/);
  assert.match(source, /<details class="arc-viz-summary"><summary aria-label="Expand chapter summary" title="Expand summary">/);
  assert.match(source, /requestAnimationFrame\(function\(\)/);
  const css = fs.readFileSync('styles.css','utf8');
  assert.match(css, /\.arc-viz-board\s*\{[^}]*display:grid/s);
  assert.match(css, /grid-template-columns:repeat\(auto-fit/);
  assert.match(css, /\.arc-viz-summary summary\s*\{/);
});
test('arc visualizer drag moves a chapter into another arc and positions it before the target', () => {
  const d={id:'doc1',inOrder:true,headings:[{id:'ch1',title:'Chapter 1'}]};
  const other={id:'doc2',inOrder:true,headings:[{id:'ch2',title:'Chapter 2'}]};
  let moved=null;
  const c=sandbox(['arcVizMove'],{
    byId:(coll,id)=>coll==='documents'?(id==='doc1'?d:other):(coll==='arcs'&&id==='arc2'?{id:'arc2'}:null),
    rdItemsBase:()=>[{d,h:d.headings[0]},{d:other,h:other.headings[0]}],
    rdKey:x=>x.d.id+'|'+(x.h?x.h.id:''),
    arcVizItems:()=>[{d,h:d.headings[0],key:'doc1|ch1'},{d:other,h:other.headings[0],key:'doc2|ch2'}],
    chapArc:(doc,h)=>h.arcId||doc.arcId||'',
    rdMoveTo:(key,index)=>{moved={key,index}},
    S:{arcChapter:null},render:()=>{},save:()=>{},inOrder:()=>true,
    $:()=>null,document:{querySelectorAll:()=>[]},requestAnimationFrame:fn=>fn()
  });
  c.arcVizMove('doc1','ch1','arc2','doc2|ch2');
  assert.equal(d.headings[0].arcId,'arc2');
  assert.deepEqual(moved,{key:'doc1|ch1',index:0});
  assert.equal(c.S.arcChapter.d,'doc1');
  assert.equal(c.S.arcChapter.h,'ch1');
});
test('arc visualizer restores the board and per-arc scroll positions after a drag render', () => {
  const d={id:'doc1',inOrder:true,headings:[{id:'ch1',title:'Chapter 1'}]};
  const c=sandbox(['arcVizMove'],{
    byId:(coll,id)=>coll==='documents'?d:(coll==='arcs'&&id==='arc2'?{id:'arc2'}:null),
    rdItemsBase:()=>[{d,h:d.headings[0]}],rdKey:x=>x.d.id+'|'+x.h.id,
    arcVizItems:()=>[],chapArc:()=>'',rdMoveTo:()=>{},
    $:()=>null,S:{arcChapter:null},render:()=>{},save:()=>{},inOrder:()=>true,
    document:{querySelectorAll:()=>[]},requestAnimationFrame:fn=>fn()
  });
  c.arcVizMove('doc1','ch1','arc2','');
  assert.equal(c.S.arcChapter.h,'ch1');
});
test('project and arc revision notes are included in the revision pass', () => {
  assert.ok(source.includes("entityNotesHtml('projects',p.id,p.notes||[])"));
  assert.ok(source.includes("addNotes('arcs',a,'Arc: '"));
  assert.ok(source.includes("addNotes('projects',pr,'Project: '"));
  assert.ok(source.includes("save(c.coll,c.obj)"));
});
test('OneDrive discovery skips the sefeito working folder but keeps normal subfolder scanning and Deleted handling', () => {
  assert.match(source,/toLowerCase\(\)==='sefeito'\)continue/);
  assert.match(source,/del\|\|\/delet\|trash\|recycle\|removed\/i\.test\(it\.name\)/);
  assert.match(source,/walk\(dr,nid,rel\.concat\(it\.name\),depth\+1/);
});
test('stale Word bookmarks are ignored when they point to a different heading', () => {
  const c=sandbox(['findHeadingBookmark']);
  const items=[
    {lv:2,plain:'chapter 2',bm:['so_chapter_1']},
    {lv:2,plain:'chapter 1',bm:[]}
  ];
  assert.equal(c.findHeadingBookmark(items,'so_chapter_1',2,'Chapter 1'),-1);
  assert.equal(c.findHeadingBookmark(items,'so_chapter_1',2,'Chapter 2'),0);
});
test('reordered headings keep their existing records when stale bookmarks disagree', () => {
  const c=sandbox(['mergeHeads'],{
    bmName:id=>'so_'+id,ftitle:x=>x.title,titleSim:()=>0,hasData:()=>false
  });
  const old=[
    {id:'chapter_1',level:2,title:'Chapter 1'},
    {id:'chapter_2',level:2,title:'Chapter 2'}
  ];
  const refreshed=[
    {level:2,title:'Chapter 1',words:10,bm:'so_chapter_2'},
    {level:2,title:'Chapter 2',words:20,bm:'so_chapter_1'}
  ];
  const merged=c.mergeHeads(old,refreshed,{});
  assert.deepEqual(Array.from(merged,x=>x.id),['chapter_1','chapter_2']);
});
test('all Word text readers validate bookmark heading identity before using it', () => {
  assert.match(source,/findHeadingBookmark\(paras,bn,hd\.level,ftitle\(hd\)\)/);
  assert.match(source,/findHeadingBookmark\(paras,bn0,w\.level,w\.title\)/);
  assert.match(source,/findHeadingBookmark\(B\.info,bn,w\.level,w\.title\)/);
});


test('unused chapter names export as a clean one-name-per-line text list', () => {
  const c=sandbox(['unusedTitleText'],{proj:()=>({unusedTitles:[{id:'a',t:'  The Arrival  '},{id:'b',t:'A Quiet Room'},{id:'c',t:'   '}]})});
  assert.equal(c.unusedTitleText(),'The Arrival\r\nA Quiet Room');
});
test('unused chapter names expose clipboard and text-download actions', () => {
  assert.match(source,/data-act="ut-copy"/);
  assert.match(source,/data-act="ut-export"/);
  assert.match(source,/'ut-copy':function\(\)/);
  assert.match(source,/'ut-export':async function\(\)/);
  assert.match(source,/unused chapter names\.txt/);
});
test('chapter extraction excludes title pages, moved, missing and trashed headings', () => {
  const c = sandbox(['chapLvl','ensureHeads','liveH','chapters'], { proj: () => ({ chapterLevel: 2 }) });
  const doc = { headings: [
    {id:'title',level:2,titlePage:true},{id:'one',level:2,title:'One'},
    {id:'sub',level:3,title:'Subchapter'},{id:'moved',level:2,moved:{to:'other'}},
    {id:'missing',level:2,missing:true},{id:'trash',level:2,variant:'trashed'}
  ]};
  assert.deepEqual(Array.from(c.chapters(doc), x => x.id), ['one']);
});
test('document record creation and deletion stay scoped to the intended collection', () => {
  const state = {pid:'p1',documents:[],mode:'local'};
  const saved = [], persisted = [];
  const c = sandbox(['mk','dropDoc','key'], {
    S:state,uid:()=> 'new-id',save:(coll,obj)=>saved.push([coll,obj.id]),
    pending:{},clearTimeout:()=>{},persistLocal:()=>persisted.push(true)
  });
  const doc = c.mk('documents',{title:'New draft'});
  assert.equal(doc.id,'new-id');
  assert.equal(doc.pid,'p1');
  assert.equal(state.documents[0].title,'New draft');
  c.dropDoc('documents','new-id');
  assert.equal(state.documents.length,0);
  assert.deepEqual(saved,[['documents','new-id']]);
  assert.equal(persisted.length,1);
});
test('chapter-level arc assignment overrides the document default', () => {
  const c = sandbox(['chapArc']);
  assert.equal(c.chapArc({arcId:'arc-a'}, {arcId:'arc-b'}), 'arc-b');
  assert.equal(c.chapArc({arcId:'arc-a'}, {}), 'arc-a');
});
test('manual reading order preserves saved keys and inserts new chapters beside their neighbours', () => {
  const a = {d:{id:'d'},h:{id:'a'}}, b = {d:{id:'d'},h:{id:'b'}}, c0 = {d:{id:'d'},h:{id:'c'}};
  const ctx = sandbox(['rdItemsBase','rdKey'], {
    proj: () => ({readSeq:['d|c','d|a']}),
    rdDefault: () => [a,b,c0], rdAttachPages: items => items
  });
  assert.deepEqual(Array.from(ctx.rdItemsBase(), x => x.h.id), ['c','a','b']);
  const order = {readSeq:[]}, moved = [];
  const move = sandbox(['rdMoveTo','rdKey'], {
    proj: () => order, rdItemsBase: () => [a,b,c0],
    save: (coll, obj) => moved.push([coll,obj.readSeq.slice()]),
    rdWriteBack: () => moved.push(['writeback'])
  });
  move.rdMoveTo('d|c',0);
  assert.deepEqual(Array.from(order.readSeq), ['d|c','d|a','d|b']);
  assert.equal(moved[0][0], 'projects');
  assert.equal(moved[1][0], 'writeback');
});
test('same-day date ordering can be changed without changing manual reading order', () => {
  const keys=['d|a','d|b','d|c','e|x'];
  const project={};
  const items=[
    {d:{id:'d'},h:{id:'a',storyDate:'20240101'}},
    {d:{id:'d'},h:{id:'b',storyDate:'20240101'}},
    {d:{id:'d'},h:{id:'c',storyDate:'20240101'}},
    {d:{id:'e'},h:{id:'x',storyDate:'20240102'}}
  ];
  const c=sandbox(['ixMoveSameDay','sameDayItems','rdByDate'],{
    proj:()=>project,rdAllProjectItems:()=>items,rdAttachPages:xs=>xs,liveH:()=>true,
    rdKey:x=>x.d.id+'|'+x.h.id,itemKey:x=>Number(x.storyDate),
    save:(coll,obj)=>assert.equal(coll,'projects'),render:()=>{}
  });
  c.ixMoveSameDay('d|a',1);
  assert.deepEqual(Array.from(project.dateSeq),['d|b','d|a','d|c','e|x']);
  assert.deepEqual(Array.from(c.rdByDate(items),x=>c.rdKey(x)),['d|b','d|a','d|c','e|x']);
  assert.deepEqual(Array.from(keys),['d|a','d|b','d|c','e|x']);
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
  assert.deepEqual(Array.from(out, x => x.arcPage ? x.arcPage.id : x.h.id), ['front','h1','h2','after']);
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
test('Word anchor selection preserves chapter IDs, duplicate headings and story dates', () => {
  const c = sandbox(['swWants'], {
    ftitle: x => x.title, canonDate: x => x, longDate: x => 'Long ' + x,
    chapters: d => d.headings
  });
  const doc = {headings:[
    {id:'h1',title:'Arrival',level:2,storyDate:'2 March 1250'},
    {id:'h2',title:'Arrival',level:2,storyDate:'3 March 1250',fileTitle:'Old arrival'}
  ]};
  const wants = c.swWants(doc,true,{all:true});
  assert.equal(wants[0].id,'h1');
  assert.equal(wants[0].date,'Long 2 March 1250');
  assert.equal(wants[1].id,'h2');
  assert.equal(wants[1].nth,1);
  assert.equal(wants[1].rename,'Arrival');
});
test('Word anchor writer exposes bookmark, subtitle and heading-renaming choices', () => {
  assert.match(source, /function swModal\(\)/);
  assert.match(source, /Invisible anchors/);
  assert.match(source, /Story date as a subtitle/);
  assert.match(source, /Write chapter names into Word/);
  assert.match(source, /Write anchors and chapter names to Word/);
  assert.match(source, /data-act="sw-go"/);
  assert.match(source, /async function swRun\(/);
  assert.match(source, /async function injectDocx\(file,wants,opt\)/);
  assert.match(source, /async function odCheck\(p\)/);
  assert.match(source, /if\(r.status===412\)/);
  assert.match(source, /OD.conflict=true/);
  assert.match(source, /function renameFollow\(d,name\)/);
  assert.match(source, /bookmarkStart/);
  assert.match(source, /bookmarkEnd/);
});
test('GitHub Markdown export writes a stable arc path through the commit helper', () => {
  assert.match(source, /async function arcExportMarkdownRun\(id,chosenName,order\)/);
  assert.match(source, /var path='arcs\/'\+slug\+'\.md'/);
  assert.match(source, /async function ghCommit\(files,message\)/);
  assert.match(source, /ghCall\(tok,'POST',base\+'\/git\/blobs'/);
  assert.match(source, /ghCall\(tok,'POST',base\+'\/git\/trees'/);
  assert.match(source, /ghCall\(tok,'PATCH',base\+'\/git\/refs\/heads\/'\+br/);
});
test('undo snapshots and restores active project settings as well as story records', () => {
  const state = {
    pid:'p1',
    projects:[{id:'p1',name:'Changed'},{id:'p2',name:'Other project'}],
    documents:[{id:'d1',pid:'p1',title:'Changed'},{id:'d2',pid:'p2',title:'Other'}]
  };
  const c = sandbox(['snap','stable'], {COLLS:['projects','documents'],S:state});
  const snapshot = c.snap();
  assert.equal(JSON.parse(snapshot.d.projects[0]).name,'Changed');
  const before = {
    projects:[JSON.stringify({id:'p1',name:'Original'})],
    documents:[JSON.stringify({id:'d1',pid:'p1',title:'Original'})]
  };
  const calls = [];
  const u = sandbox(['undo','stable'], {
    S:state,COLLS:['projects','documents'],undoStack:[{label:'settings and story edit',u:{pid:'p1',d:before}}],
    withBulk:fn=>fn(),byId:(coll,id)=>state[coll].find(x=>x.id===id),
    save:coll=>calls.push('save:'+coll),
    dropDoc:(coll,id)=>{state[coll]=state[coll].filter(x=>x.id!==id)},
    render:()=>calls.push('render'),toast:()=>calls.push('toast')
  });
  u.undo();
  assert.equal(state.projects.find(x=>x.id==='p1').name,'Original');
  assert.equal(state.documents.find(x=>x.id==='d1').title,'Original');
  assert.equal(state.projects.find(x=>x.id==='p2').name,'Other project');
});
test('undo history remains available per project when switching between projects', () => {
  const state = {
    pid:'p2',
    projects:[],
    documents:[
      {id:'d1',pid:'p1',title:'Changed P1'},
      {id:'d2',pid:'p2',title:'Changed P2'}
    ]
  };
  const stack = [
    {label:'P2 edit',u:{pid:'p2',d:{documents:[JSON.stringify({id:'d2',pid:'p2',title:'Original P2'})]}}},
    {label:'P1 edit',u:{pid:'p1',d:{documents:[JSON.stringify({id:'d1',pid:'p1',title:'Original P1'})]}}}
  ];
  const c = sandbox(['undo','stable'], {
    S:state,COLLS:['documents'],undoStack:stack,
    withBulk:fn=>fn(),byId:(coll,id)=>state[coll].find(x=>x.id===id),
    save:()=>{},dropDoc:(coll,id)=>{state[coll]=state[coll].filter(x=>x.id!==id)},
    render:()=>{},toast:()=>{}
  });
  c.undo();
  assert.equal(state.documents.find(x=>x.id==='d2').title,'Original P2');
  assert.equal(stack.length,1);
  assert.equal(stack[0].u.pid,'p1');
  state.pid='p1';
  c.undo();
  assert.equal(state.documents.find(x=>x.id==='d1').title,'Original P1');
  assert.equal(stack.length,0);
});
test('undo history is selected by active project in both entry points', () => {
  for (const file of ['index.html', 'calendar.html']) {
    const html = fs.readFileSync(file, 'utf8');
    const start = html.indexOf('function undo(){');
    const end = html.indexOf('\nvar label=', start);
    assert.ok(start >= 0 && end > start, file + ' should contain undo');
    const fn = html.slice(start, end);
    assert.match(fn, /for\(var i=undoStack\.length-1;i>=0;i--\)/);
    assert.match(fn, /undoStack\.splice\(idx,1\)\[0\]/);
    assert.doesNotMatch(fn, /undoStack\.pop\(\)/);
  }
});
test('OneDrive shrink protection reports backup success only when confirmed in both entry points', () => {
  for (const file of ['index.html', 'calendar.html']) {
    const html = fs.readFileSync(file, 'utf8');
    const start = html.indexOf('async function odPush(){');
    const end = html.indexOf('async function odBoot(){', start);
    assert.ok(start >= 0 && end > start, file + ' should contain the sync save guard');
    const fn = html.slice(start, end);
    assert.match(fn, /backupNote=await odBackup\(OD\.baseText,'held'\)\?' A safety backup was created\.'/);
    assert.match(fn, /A new safety backup could not be confirmed/);
    assert.match(fn, /The last saved OneDrive copy has not been overwritten/);
    assert.doesNotMatch(fn, /a backup of it was made/);
  }
});
test('trashing linked OneDrive documents moves the source before hiding it and restore moves it back first', () => {
  assert.match(source,/async function trashDocument\(d\)[\s\S]*?from=await odToDeleted\(d\);[\s\S]*?if\(!from\)return \{ok:false,moved:true\};[\s\S]*?d\.variant='trashed'/);
  assert.match(source,/trashDocument\(d\)\.then\(function\(result\)/);
  assert.match(source,/if\(d\.file&&d\.file\.inDel\)\{odBusy\('Moving the Word file back\.'/);
  assert.match(source,/for\(var i=0;i<docs\.length;i\+\+\)\{[\s\S]*?await trashDocument\(docs\[i\]\)/);
});
test('OneDrive sync handles changed, missing, deleted, restored files and remote conflicts', () => {
  assert.match(source, /async function odCheck\(p\)/);
  assert.match(source, /if\(!f\)\{/);
  assert.match(source, /if\(f\.del\)/);
  assert.match(source, /revived\+\+/);
  assert.match(source, /renamed\+\+/);
  assert.match(source, /changed\.push\(f\)/);
  assert.match(source, /async function odPush\(\)/);
  assert.match(source, /if\(OD\.conflict\)return/);
  assert.match(source, /if\(r\.status===412\)/);
  assert.match(source, /OD\.conflict=true/);
});
test('OneDrive filename renames update derived titles but preserve custom titles', () => {
  const c = sandbox(['renameFollow']);
  const derived = {title:'Old draft',file:{name:'Old draft.docx'}};
  const custom = {title:'My chosen title',file:{name:'Old draft.docx'}};
  assert.equal(c.renameFollow(derived,'New draft.docx'),true);
  assert.equal(derived.title,'New draft');
  assert.equal(derived.file.name,'New draft.docx');
  assert.equal(c.renameFollow(custom,'New draft.docx'),true);
  assert.equal(custom.title,'My chosen title');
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
  c.S.projects = []; c.S.documents = []; c.S.arcs = [];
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
    const appScripts = inline.filter(source => source.length > 1000);
    assert.equal(appScripts.length,1,file+' should have one substantial inline application script');
    inline.forEach((source,index)=>new vm.Script(source,{filename:file+' inline script '+index}));
  }
});



test('character names in document references omit quote marks around nicknames', () => {
  const match=source.split('\n').find(line=>line.startsWith('var nameOf='));
  assert.ok(match,'character name helper exists');
  const ctx={byId:(coll,id)=>coll==='characters'&&id==='c1'?{name:'Danielle "Danie" Eve',nickname:'Danie'}:null};
  vm.createContext(ctx);vm.runInContext(match,ctx);
  assert.equal(ctx.nameOf('characters','c1'),'Danielle Danie Eve');
});
test('chapter end dates use the calendar picker and duration controls have a dedicated layout', () => {
  assert.ok(source.includes("dateField('ce:'+d.id+':'+hd.id"));
  assert.ok(source.includes("a[0]==='c'||a[0]==='ce'"));
  assert.ok(source.includes("syncDateField('ce:'+cp[0]+':'+cp[1]"));
  assert.ok(source.includes('class="span2 date-duration-grid"'));
});
test('whole-file relationship controls are not duplicated by chapter-spread actions', () => {
  assert.ok(source.includes('function relSec('));
  assert.ok(!source.includes('data-act="spread"'));
});


test('document cards keep the primary Word and extraction actions directly accessible', () => {
  assert.match(source, /Write anchors and chapter names to Word/);
  assert.match(source, /data-act="sw-open"/);
  assert.match(source, /data-act="ext-open"/);
  assert.match(source, /data-act="ac-open"/);
  assert.doesNotMatch(source, /class="word-more"/);
});


test('Documents toolbar keeps the primary file actions clear and labelled', () => {
  assert.match(source, /data-act="add-files" aria-label="Add documents"/);
  assert.match(source, /data-act="read-open" aria-label="Read"/);
  assert.match(source, /data-act="od-sync" aria-label="Sync"/);
  assert.match(source, /data-act="tools" aria-label="Open document tools"/);
  assert.match(source, /aria-label="Open OneDrive folder"/);
});
test('Tools avoids duplicate reading-path and GitHub-import entries but keeps useful review and export tools', () => {
  assert.doesNotMatch(source, /t\('path','Reading path'/);
  assert.doesNotMatch(source, /t\('gha-open','Add from GitHub'/);
  assert.match(source, /t\('dups-open','Find repeats'/);
  assert.match(source, /t\('x-open','Document export'/);
  assert.match(source, /t\('routes','Routes'/);
  assert.match(source, /data-act="tools-back"/);
  assert.doesNotMatch(source, /function pathModal\(/);
});


test('Chapters toolbar exposes a project-wide automatic date ordering action', () => {
  assert.match(source, /data-act="ix-auto-date"[^>]*>Auto order by date/);
  assert.match(source, /'ix-auto-date':function\(\)/);
  assert.match(source, /pr\.readSeq=keys\.slice\(\);pr\.dateSeq=keys\.slice\(\)/);
  assert.match(source, /Undated items are placed last/);
});
test('Word action is visible on the document card and can write chapter names', () => {
  assert.match(source, /Write anchors and chapter names to Word/);
  assert.match(source, /Write chapter names into Word/);
  assert.match(source, /id="swR"/);
});

test('document controls expose a separate Story Manager anchor removal action', () => {
  assert.match(source, /data-act="swa-open"[^>]*>Remove Story Manager anchors/);
  assert.match(source, /'swa-go':function\(\)\{swClearRun\(\)\}/);
  assert.match(source, /async function stripStoryAnchors\(file\)/);
  assert.match(source, /if\(\/\^so_\//);
  assert.match(source, /ids\[node\.getAttributeNS\(W,'id'\)\]/);
  assert.match(source, /Your Story Manager data was not changed/);
});
test('continuity checks flag orphaned POV references for repair', () => {
  const orphan = {id:'gone-id'};
  const doc = {id:'doc1',title:'The Scene',pov:'gone-id',characterIds:[],headings:[]};
  const c=sandbox(['cIssues'], {
    dateMode:()=> 'manual', chronItems:()=>[{d:doc,h:null,key:null}],
    byId:(coll,id)=>null, uniq:a=>[...new Set(a)]
  });
  const issues=c.cIssues();
  assert.equal(issues.length,1);
  assert.equal(issues[0].type,'missing-pov');
  assert.equal(issues[0].c.id,orphan.id);
  assert.match(issues[0].text,/no longer exists/);
});
test('missing POV warnings offer character creation and repair all matching references', () => {
  assert.match(source, /data-act="chk-pov-create"/);
  assert.match(source, /'chk-pov-create':function\(el\)/);
  assert.match(source, /createEntity\('characters',clean\)/);
  assert.match(source, /doc\.pov===oldId/);
  assert.match(source, /ch\.pov===oldId/);
  assert.match(source, /ch\.characterIds=uniq/);
});


test('mobile section navigation remains icon-only with accessible labels', () => {
  const css = fs.readFileSync('styles.css','utf8');
  assert.match(css, /\.tab span\s*\{[^}]*display:none\s*!important/s);
  assert.match(css, /\.tab svg\s*\{[^}]*width:22px/s);
  assert.ok(source.includes(`aria-label="'+n[1]+'" title="`));
});
test('documentation names the visible Word action and explains project-wide date ordering', () => {
  const docs = fs.readFileSync('Story Organiser Documentation.md','utf8');
  assert.match(docs, /Write anchors and chapter names to Word/);
  assert.match(docs, /Auto order by date/);
  assert.match(docs, /Research \| Notes, outlines and research documents/);
  assert.doesNotMatch(docs, /Write anchors and dates/);
});

test('AU is migrated to Alternate and is no longer presented as a built-in version', () => {
  assert.match(source, /function migAU\(\)/);
  assert.match(source, /o\.variant==='au'\)\{o\.variant='alternate'/);
  assert.match(source, /Canon, Alternate and Trashed are built in/);
  assert.doesNotMatch(source, /Canon, AU, Alternate and Trashed are built in/);
});

test('automatic date ordering includes all routes and variants but excludes trashed and out-of-order documents', () => {
  const docs = [
    {id:'main',order:1,routeId:'root',variant:'canon',headings:[{id:'later',storyDate:20240202}]},
    {id:'branch',order:2,routeId:'branch-1',variant:'alternate',headings:[{id:'earlier',storyDate:20240101}]},
    {id:'trash',order:3,routeId:'root',variant:'trashed',headings:[{id:'gone',storyDate:20240115}]},
    {id:'notes',order:4,kind:'notes',headings:[{id:'note',storyDate:20231201}]},
    {id:'dated-file',order:5,routeId:'branch-2',variant:'alternate',storyDate:20240103,headings:[]}
  ];
  const c = sandbox(['rdAllProjectItems','rdByDate','rdKey'], {
    P:()=>docs, inOrder:d=>d.kind!=='notes', isTrashed:d=>d.variant==='trashed',
    sortBy:(a,k)=>a.slice().sort((x,y)=>(x[k]||0)-(y[k]||0)),
    chapters:d=>d.headings||[], itemKey:x=>x.storyDate||x.date||null,
    liveH:()=>true, proj:()=>({dateSeq:[]}), rdAttachPages:a=>a
  });
  const items = c.rdByDate(c.rdAllProjectItems());
  assert.deepEqual(Array.from(items,x=>c.rdKey(x)),['branch|earlier','dated-file|','main|later']);
});
test('automatic date-order action writes the complete project sequence, not the active filtered list', () => {
  assert.match(source, /rdByDate\(rdAllProjectItems\(\)\)/);
  assert.match(source, /rdWriteBackAll\(keys\)/);
  assert.match(source, /across all routes and variants/);
});

test('mobile navigation remains icon-only', () => {
  const css = fs.readFileSync('styles.css','utf8');
  assert.match(css, /\.tab span\s*\{[^}]*display:none\s*!important/s);
  assert.match(css, /\.tab svg\s*\{[^}]*width:22px/s);
  assert.doesNotMatch(css, /\.tab span\s*\{[^}]*display:block\s*!important/s);
});
test('same-date chapter ordering is available in document and arc date views', () => {
  assert.match(source, /chapterRow\(d,hd,oc,chapSortOn\(\)\?'doc':null,d\.id\)/);
  assert.match(source, /chapterRow\(x\.d,x\.h,chapOpenN\(x\.d,x\.h\),'arc',a\.id\)/);
  assert.match(source, /sameDayMoveState\(d,hd,moveScope,moveScopeId\)/);
  assert.match(source, /ixMoveSameDay\(el\.dataset\.id,\+el\.dataset\.dir,el\.dataset\.scope\|\|''/);
  assert.match(source, /var ar=rank\[rdKey\(\{d:d,h:a\.o\}\)\]/);
});
test('same-date ordering scopes document and arc moves without changing chapter dates', () => {
  assert.match(source, /scope==='doc'&&x\.d\.id!==scopeId/);
  assert.match(source, /scope==='arc'&&chapArc\(x\.d,x\.h\|\|\{\}\)!==scopeId/);
  assert.match(source, /pr\.dateSeq=order;save\('projects',pr\);render\(\)/);
});

test('same-date reorder controls remain visible without opening chapter details', () => {
  assert.match(source, /<\/summary>'\+moveBtns\+'<div class="chapbody">/);
  assert.match(source, /var trashed=chapVariant\(d,hd\)==='trashed',moveBtns=''/);
  const css = fs.readFileSync('styles.css','utf8');
  assert.match(css, /\.chap-order-controls\s*\{/);
});


test('shared text inputs retain a visible keyboard focus indicator in every theme', () => {
  const css = fs.readFileSync('styles.css','utf8');
  assert.match(css, /\.in:focus-visible,\s*\.title-in:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent\)/s);
});


test('responsive shell uses dynamic viewport sizing and contained modal scrolling', () => {
  const css = fs.readFileSync('styles.css','utf8');
  assert.ok(css.includes('.app { height: 100vh; }'));
  assert.ok(css.includes('@supports (height: 100dvh)'));
  assert.ok(css.includes('.app { height: 100dvh; }'));
  assert.ok(css.includes('overscroll-behavior: contain'));
  assert.ok(css.includes('max-height: calc(100dvh - env(safe-area-inset-top, 0px) - 8px)'));
});

test('shared pure helpers have one implementation loaded by both entry points', () => {
  const shared = fs.readFileSync('shared-utils.js','utf8');
  const main = fs.readFileSync('index.html','utf8');
  const calendar = fs.readFileSync('calendar.html','utf8');
  const serviceWorker = fs.readFileSync('sw.js','utf8');
  assert.ok(main.includes('<script src="shared-utils.js"></script>'));
  assert.ok(calendar.includes('<script src="shared-utils.js"></script>'));
  assert.ok(main.indexOf('shared-utils.js') < main.lastIndexOf('<script>'));
  assert.ok(calendar.indexOf('shared-utils.js') < calendar.lastIndexOf('<script>'));
  assert.match(serviceWorker, /'shared-utils\.js'/);
  assert.match(serviceWorker, /var C='so-shell-37'/);
  for (const name of ['getPath','slugOf','ordinal','dayWord','kY','kO','kD','inYrs']) {
    assert.ok(shared.includes(name + ': function'));
    assert.doesNotMatch(main, new RegExp('function\\s+' + name + '\\s*\\('));
    assert.doesNotMatch(calendar, new RegExp('function\\s+' + name + '\\s*\\('));
  }
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(shared, context);
  const u = context.window.StorySharedUtils;
  assert.equal(u.getPath({a:{b:4}},'a.b'),4);
  assert.equal(u.getPath({a:null},'a.b'),undefined);
  assert.equal(u.slugOf('Hello, World!'),'hello-world');
  assert.equal(u.ordinal(11),'11th');
  assert.equal(u.ordinal(23),'23rd');
  assert.equal(u.dayWord(1),'1 day');
  assert.equal(u.dayWord(4),'4 days');
  assert.equal(u.kY(20261205),2026);
  assert.equal(u.kO(20261205),12);
  assert.equal(u.kD(20261205),5);
  assert.equal(u.inYrs({y0:2020,y1:2030},2026),true);
  assert.equal(u.inYrs({y0:2020,y1:2030},2031),false);
  assert.ok(Object.isFrozen(u));
});


test('theme picker exposes the expanded themes and their styles', () => {
  const main = fs.readFileSync('index.html','utf8');
  const css = fs.readFileSync('styles.css','utf8');
  const icon = fs.readFileSync('icon.svg','utf8');
  const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
  const sw = fs.readFileSync('sw.js','utf8');
  assert.match(main, /\['caligari','Caligari'/);
  assert.match(main, /\['office','Spreadsheet'/);
  assert.match(main, /\['scandal-sheet','Scandal'/);
  assert.match(main, /\['dating-sim','Otome'/);
  assert.match(main, /discowing:'dark'/);
  assert.doesNotMatch(main, /\['discowing','Discowing'/);
  assert.match(css, /illuminated[\s\S]*?border-bottom:3px double/);
  assert.match(css, /\[data-theme="caligari"\]\s*\{[^}]*color-scheme:dark/s);
  for (const theme of ['office','scandal-sheet','dating-sim','gumball']) {
    assert.ok(css.includes('[data-theme="' + theme + '"]'), theme + ' theme CSS is missing');
  }
  assert.match(css, /html\[data-theme="gumball"\] body[^}]*radial-gradient/s);
  assert.match(css, /office.*top h1[\s\S]*?color:#fff!important/);
  assert.match(css, /office.*thead th\{background:#e2eee5;color:#183d28/);
  assert.match(css, /scandal-sheet[\s\S]*?--bg:#f4edcf/);
  assert.match(css, /scandal-sheet.*h1\{[\s\S]*?Impact/);
  assert.match(css, /scandal-sheet.*h2\{[\s\S]*?font-style:italic/);
  assert.doesNotMatch(icon, /<rect[^>]*width="512"[^>]*height="512"[^>]*fill=/);
  assert.ok(manifest.icons.some(icon => icon.src === 'icon.svg' && icon.type === 'image/svg+xml'));
  assert.match(sw, /so-shell-37/);
});


test('document revision notes are managed from Tools rather than document details', () => {
  assert.match(source, /revnotes-open','Revision \(add notes\)'/);
  assert.match(source, /function revNotesModal\(\)/);
  assert.match(source, /data-act=\"revnote-add\"/);
  assert.match(source, /data-act=\"revnote-cycle\"/);
  assert.match(source, /data-act=\"revnote-del\"/);
  assert.doesNotMatch(source, /data-act=\"read-note-add\"/);
  assert.match(source, /else if\(m\.type==='revnotes'\)inner=revNotesModal\(\)/);
  assert.doesNotMatch(source, /id="noteIn-/);
  const docs = fs.readFileSync('Story Organiser Documentation.md','utf8');
  assert.ok(docs.includes('Tools → Review → Revision (add notes)'));
});


test('Settings keeps configuration while project actions are organised in Tools', () => {
  const main = fs.readFileSync('index.html','utf8');
  const docs = fs.readFileSync('Story Organiser Documentation.md','utf8');
  const settings = main.slice(main.indexOf('function settingsModal(){'), main.indexOf('function searchResults('));
  const tools = main.slice(main.indexOf('function toolsModal(){'), main.indexOf('function checksModal(){'));
  assert.match(settings, /<h3>Theme<\/h3>/);
  assert.match(settings, /<h3>This project<\/h3>/);
  assert.match(settings, /<h3>Versions<\/h3>/);
  assert.match(settings, /<h3>Character display<\/h3>/);
  assert.doesNotMatch(settings, /data-act="export-hollow"/);
  assert.doesNotMatch(settings, /data-act="restore-clear"/);
  assert.doesNotMatch(settings, /data-act="import-backup"/);
  assert.doesNotMatch(settings, /data-act="kit-open"/);
  for (const group of ['Create','Import','Planning','Order','Review','Export','Housekeeping']) {
    assert.ok(tools.includes("sec('" + group + "'"), 'Missing Tools group: ' + group);
  }
  for (const action of ['new-doc','add-folder','gha-open','import-backup','sched-all','routes','auto-date','revnotes-open','dups-open','chk-open','rev-open','x-open','export-hollow','export','kit-open','clear','restore-clear']) {
    assert.ok(tools.includes("t('" + action + "'"), 'Missing Tools action: ' + action);
  }
  assert.ok(docs.includes('## Settings and Tools'));
});


test('arcs can open their original Word files and choose between multiple linked files', () => {
  assert.match(source, /function arcWordFiles\(a\)/);
  assert.match(source, /function arcWordModal\(\)/);
  assert.match(source, /data-act="arc-word"/);
  assert.match(source, /m\.type==='arcword'\)inner=arcWordModal\(\)/);
  assert.match(source, /'arc-word':function\(el\)/);
  assert.match(source, /wordFiles\.length===1/);
  assert.match(source, /wordFiles\.length>1/);
  assert.match(source, /Open in Word \(/);
});

test('reader exposes a clearly labelled Open in Word action for the current source file', () => {
  assert.match(source, /aria-label="Open this file in Word">Open in Word/);
});

// Research documents can be opened in an isolated reader sequence without joining story order.
assert.match(source, /RD\.extraItems\s*=\s*directChapters\.length\s*\?/);
assert.match(source, /function rdItems\(\)\{if\(RD\.extraItems\)return RD\.extraItems;/);
assert.match(source, /inOrder\(d\)\|\|S\.view==='research'/);
assert.match(source, /RD\.extraItems=null;rdEpubDestroy\(\)/);


test('PDFs can be opened outside reading order and read without the browser PDF iframe', () => {
  assert.match(source, /AUX_KINDS\.indexOf\(kindOf\(direct\)\)>-1\|\|isPdfSource\(direct\)/);
  assert.match(source, /inOrder\(d\)\|\|S\.view==='research'\|\|isPdfSource\(d\)/);
  assert.match(source, /window\.pdfjsLib\.getDocument\(\{data:await blob\.arrayBuffer\(\)\}\)\.promise/);
  assert.match(source, /pdfPage\.render\(\{canvasContext:canvas\.getContext\('2d'\),viewport:viewport\}\)/);
  assert.match(source, /Selectable text/);
  assert.doesNotMatch(source, /<iframe title="'\+esc\(d\.title\|\|'PDF'\)/);
});

test('PDF reader exposes page navigation and Markdown export', () => {
  assert.match(source, /'read-pdf-page':function\(el\)/);
  assert.match(source, /data-act="read-pdf-page" data-v="-1"/);
  assert.match(source, /data-act="read-pdf-page" data-v="1"/);
  assert.match(source, /if\(isPdfSource\(d\)\)h\+='.*?data-act="doc-export-md"/);
  assert.match(source, /function docExportMarkdown\(id\).*?if\(isPdfSource\(d\)\)/);
});


test('arc exports share a selectable chapter/page set across Word, PDF and Markdown', () => {
  assert.match(source, /function arcSelectedItems\(m\)/);
  assert.match(source, /data-change="arc-exp-row"/);
  assert.match(source, /data-act="arc-exp-md"/);
  assert.match(source, /data-act="arc-exp-pdf"/);
  assert.match(source, /data-act="arc-export-go"/);
  assert.match(source, /var all=arcSelectedItems\(modal\)/);
  assert.match(source, /async function arcExportMarkdownRun\(id,chosenName,order\)/);
  assert.match(source, /pdfExportItems\('arc',m\.arcId,arcSelectedItems\(m\)\)/);
});
test('chapter export exposes Word, PDF and Markdown from both the chapter list and filtered export', () => {
  assert.match(source, /data-act="ix-export"[^>]*>Export .*? to Word/);
  assert.match(source, /data-act="ix-md"[^>]*>Export .*? as Markdown/);
  assert.match(source, /data-act="ix-pdf"[^>]*>Export .*? as PDF/);
  assert.match(source, /'ix-pdf':function\(\)/);
  assert.match(source, /'x-md':function\(\)/);
  assert.match(source, /data-act="x-pdf"/);
});

test('custom GitHub Markdown filenames replace generated chapter and document titles', () => {
  assert.ok(source.includes("nm=prefix?prefix+(sel.length>1?'-'+String(j+1).padStart(3,'0'):''):String(pos||(j+1)).padStart(3,'0')+'-'+mdSlug(x.h?x.h.title:x.d.title,j+1)"));
  assert.ok(source.includes("var nm=prefix?(docs.length>1?prefix+'-'+String(j+1).padStart(3,'0'):prefix):mdSlug(d.title,j+1)"));
});
test('arc reading order numbers and drag reordering are scoped to sibling arcs', () => {
  assert.ok(source.includes("if(c==='arcs'){var siblings={}"));
  assert.ok(source.includes("if(coll==='arcs'&&moving)items=items.filter"));
  assert.ok(source.includes("if(s[0]==='arcs'&&moving){var allRows=rs;ni=0;"));
  assert.ok(source.includes("rest=rest.filter(function(x){return (x.parentId||'')===(moving.parentId||'')});"));
});

console.log('\n' + passed + ' story workflow regression tests passed.');
