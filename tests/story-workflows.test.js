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
    assert.equal(inline.length,1,file);
    new vm.Script(inline[0],{filename:file+' inline application script'});
  }
});
console.log('\n' + passed + ' story workflow regression tests passed.');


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
  assert.match(source, /data-act="add-files" aria-label="Add Word files"/);
  assert.match(source, /data-act="read-open" aria-label="Read"/);
  assert.match(source, /data-act="od-sync" aria-label="Sync"/);
  assert.match(source, /data-act="tools" aria-label="Open document tools"/);
  assert.match(source, /aria-label="Open OneDrive folder"/);
});
test('Tools avoids duplicate reading-path and GitHub-import entries but keeps useful review and export tools', () => {
  assert.doesNotMatch(source, /t\('path','Reading path'/);
  assert.doesNotMatch(source, /t\('gha-open','Add from GitHub'/);
  assert.match(source, /t\('dups-open','Find repeats'/);
  assert.match(source, /t\('x-open','Export'/);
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
  assert.ok(main.indexOf('shared-utils.js') < main.indexOf('<script>'));
  assert.ok(calendar.indexOf('shared-utils.js') < calendar.indexOf('<script>'));
  assert.match(serviceWorker, /'shared-utils\.js'/);
  assert.match(serviceWorker, /var C='so-shell-30'/);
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
  assert.match(main, /\['dating-sim','Dating Sim'/);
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
  assert.match(sw, /so-shell-30/);
});


test('document revision notes are managed from Tools rather than document details', () => {
  assert.match(source, /revnotes-open','Revision \(add notes\)'/);
  assert.match(source, /function revNotesModal\(\)/);
  assert.match(source, /data-act=\"revnote-add\"/);
  assert.match(source, /data-act=\"revnote-cycle\"/);
  assert.match(source, /data-act=\"revnote-del\"/);
  assert.doesNotMatch(source, /data-act=\"read-note-add\"/);
  assert.match(source, /else if\(m\.type==='revnotes'\)inner=revNotesModal\(\)/);
  assert.doesNotMatch(source, /h\+='<div class=\"sec\"><h3>Notes<\\/h3>'/);
  const docs = fs.readFileSync('Story Organiser Documentation.md','utf8');
  assert.ok(docs.includes('Tools → Review → Revision (add notes)'));
});  assert.ok(!source.includes("h+='<div class=\"sec\"><h3>Notes</h3>'"));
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
    assert.equal(inline.length,1,file);
    new vm.Script(inline[0],{filename:file+' inline application script'});
  }
});
console.log('\n' + passed + ' story workflow regression tests passed.');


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
  assert.match(source, /data-act="add-files" aria-label="Add Word files"/);
  assert.match(source, /data-act="read-open" aria-label="Read"/);
  assert.match(source, /data-act="od-sync" aria-label="Sync"/);
  assert.match(source, /data-act="tools" aria-label="Open document tools"/);
  assert.match(source, /aria-label="Open OneDrive folder"/);
});
test('Tools avoids duplicate reading-path and GitHub-import entries but keeps useful review and export tools', () => {
  assert.doesNotMatch(source, /t\('path','Reading path'/);
  assert.doesNotMatch(source, /t\('gha-open','Add from GitHub'/);
  assert.match(source, /t\('dups-open','Find repeats'/);
  assert.match(source, /t\('x-open','Export'/);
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
  assert.ok(main.indexOf('shared-utils.js') < main.indexOf('<script>'));
  assert.ok(calendar.indexOf('shared-utils.js') < calendar.indexOf('<script>'));
  assert.match(serviceWorker, /'shared-utils\.js'/);
  assert.match(serviceWorker, /var C='so-shell-30'/);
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
  assert.match(main, /\['dating-sim','Dating Sim'/);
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
  assert.match(sw, /so-shell-30/);
});


test('document revision notes are managed from Tools rather than document details', () => {
  assert.match(source, /revnotes-open','Revision \(add notes\)'/);
  assert.match(source, /function revNotesModal\(\)/);
  assert.match(source, /data-act=\"revnote-add\"/);
  assert.match(source, /data-act=\"revnote-cycle\"/);
  assert.match(source, /data-act=\"revnote-del\"/);
  assert.doesNotMatch(source, /data-act=\"read-note-add\"/);
  assert.match(source, /else if\(m\.type==='revnotes'\)inner=revNotesModal\(\)/);
  assert.doesNotMatch(source, /h\+='<div class=\"sec\"><h3>Notes<\\/h3>'/);
  const docs = fs.readFileSync('Story Organiser Documentation.md','utf8');
  assert.ok(docs.includes('Tools → Review → Revision (add notes)'));
});
