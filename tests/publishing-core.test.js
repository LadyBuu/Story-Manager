#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=require('../publishing-core.js');
let passed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name)}catch(error){console.error('✗ '+name+'\n'+error.stack);process.exitCode=1}}

test('source type recognises Word and EPUB files case-insensitively',()=>{
  assert.equal(core.sourceType('Draft.DOCX'),'word');
  assert.equal(core.sourceType('Novel.epub'),'epub');
  assert.equal(core.sourceType('folder.with.dots/book.EpUb'),'epub');
});
test('unknown and extensionless files are not treated as supported manuscript sources',()=>{
  assert.equal(core.sourceType('notes.pdf'),'');
  assert.equal(core.sourceType('no-extension'),'');
  assert.equal(core.sourceType(''),'');
});
test('EPUB source files are explicitly read-only',()=>{
  assert.equal(core.isReadOnlySource('book.epub'),true);
  assert.equal(core.isReadOnlySource('chapter.docx'),false);
  assert.equal(core.isReadOnlySource('book.pdf'),false);
});
test('page selection expands individual pages and ranges to zero-based indices',()=>{
  assert.deepEqual(core.parsePageRanges('1-3, 5, 8-9',10),[0,1,2,4,7,8]);
});
test('page selection sorts requested pages into physical PDF order',()=>{
  assert.deepEqual(core.parsePageRanges('8-9, 1-2',9),[0,1,7,8]);
});
test('page selection rejects empty, malformed and out-of-range input',()=>{
  for(const value of ['', '1,,3', 'one', '0', '1-11'])assert.throws(()=>core.parsePageRanges(value,10));
});
test('page selection rejects descending ranges and duplicate or overlapping pages',()=>{
  for(const value of ['4-2','1, 1','1-4, 4-6'])assert.throws(()=>core.parsePageRanges(value,10));
});
test('page range formatter compacts contiguous physical pages',()=>{
  assert.equal(core.formatPageRanges([0,1,2,4,7,8]),'1-3, 5, 8-9');
  assert.equal(core.formatPageRanges([]),'');
});
test('local destination capability requires a secure context and directory picker',()=>{
  const picker=function(){};
  assert.equal(core.capabilities({isSecureContext:true,showDirectoryPicker:picker}).directoryPicker,true);
  assert.equal(core.capabilities({isSecureContext:false,showDirectoryPicker:picker}).directoryPicker,false);
  assert.equal(core.capabilities({isSecureContext:true}).directoryPicker,false);
});
test('existing reader exposes the sequence and arc-page attachment points needed by story publishing',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.match(html,/function rdItemsBase\s*\(/);
  assert.match(html,/var def=rdDefault\(\), pr=proj\(\), seq=pr&&pr\.readSeq/);
  assert.match(html,/return rdAttachPages\(out\)/);
  assert.match(html,/function rdAttachPages\s*\(/);
  assert.match(html,/arcNormalizePages\(a\)/);
  assert.match(html,/function rdSlice\s*\(/);
  assert.ok(html.includes('docx|epub|pdf'));
  assert.ok(html.includes("sourceType:epub?'epub':pdf?'pdf':'word'"));

  assert.match(html,/function handleFiles\s*\([\s\S]*?sourceType:epub\?'epub':pdf\?'pdf':'word'/);
  assert.ok(html.includes("f.sourceType!=='epub'&&f.sourceType!=='pdf'"));
  assert.ok(html.includes('This source is read-only. Its original file is stored in this browser and is not uploaded or edited.'));
});
test('OneDrive EPUB reader is loaded locally and reads the registered source without write-back',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.ok(html.includes('vendor/epub.min.js'));
  assert.ok(html.includes("gfetch(odPath(od)+'/content')"));
  assert.ok(html.includes("allowScriptedContent:false"));
  assert.ok(html.includes('book.loaded.navigation'));
  assert.ok(html.includes("flow:'scrolled',manager:'continuous'"),'EPUB reader should render continuous flow across spine sections');
  assert.ok(html.includes('data-act="read-epub-prev"'));
  assert.ok(html.includes('data-act="read-epub-next"'));
  assert.ok(html.includes('data-change="read-epub-toc"'));
  assert.ok(html.includes('rdEpubDestroy()'));
  assert.ok(html.includes("'Read-only '+(f.sourceType==='pdf'?'PDF':'EPUB')+' source'"));
  const scriptStart=html.lastIndexOf('<script>'),scriptEnd=html.indexOf('</script>',scriptStart);
  const inline=scriptStart>=0&&scriptEnd>scriptStart?html.slice(scriptStart+8,scriptEnd):'';
  assert.ok(inline,'main application script is present');
  assert.doesNotThrow(()=>new vm.Script(inline),'main application JavaScript parses');
  const reader=html.slice(html.indexOf('async function rdEpubRender'),html.indexOf('function rdClose'));
  assert.doesNotMatch(reader,/method:\s*['"]PUT['"]/);
  const sw=fs.readFileSync('sw.js','utf8');
  assert.match(sw,/so-shell-36/);
  assert.ok(sw.includes('vendor/jspdf.umd.min.js'));
  assert.ok(sw.includes('publishing-core.js'));
  assert.ok(sw.includes('publishing-pdf.js'));
  assert.ok(sw.includes('vendor/epub.min.js'));
});
const pdf=require('../publishing-pdf.js');
test('PDF renderer registers an embedded Unicode TrueType font',()=>{
  const doc={addFileToVFS(){},addFont(){}};
  assert.throws(()=>pdf.registerFont(doc,''),/Unicode TrueType font/);
  assert.equal(pdf.registerFont(doc,'dGVzdA=='),'StorySans');
});
test('PDF renderer preserves selected block order and paginates overflowing content',()=>{
  const calls=[];let pages=1;
  const doc={
    internal:{pageSize:{getWidth:()=>595,getHeight:()=>180}},
    addPage(){pages++;calls.push(['page'])},
    setFont(f,s){calls.push(['font',f,s])},
    setFontSize(n){this.size=n},
    splitTextToSize(t){return [t]},
    text(t,x,y){calls.push(['text',t,x,y])},
    getNumberOfPages(){return pages}
  };
  const result=pdf.render(doc,[
    {type:'title',text:'Arc One'},
    {type:'heading',level:1,text:'Chapter One'},
    {type:'paragraph',text:'First paragraph'},
    {type:'page-break'},
    {type:'paragraph',text:'Second section'}
  ],{fontRegistered:true,margin:30});
  assert.equal(result.pageCount,pages);
  assert.deepEqual(calls.filter(x=>x[0]==='text').map(x=>x[1]),['Arc One','Chapter One','First paragraph','Second section']);
  assert.ok(pages>=2);
});
test('PDF renderer falls back to the embedded regular face when no bold face is supplied',()=>{
  const faces=[];
  const doc={
    addFileToVFS(){},addFont(file,family,style){faces.push(style)},
    internal:{pageSize:{getWidth:()=>595,getHeight:()=>842}},
    addPage(){},setFont(f,s){faces.push(s)},setFontSize(){},
    splitTextToSize(t){return [t]},text(){},getNumberOfPages(){return 1}
  };
  pdf.registerFont(doc,'dGVzdA==');
  pdf.render(doc,[{type:'heading',text:'Heading'}],{fontRegistered:true});
  assert.deepEqual(faces,['normal','normal']);
});
test('PDF renderer does not create a blank page for a leading or trailing explicit page break',()=>{
  let pages=1;
  const doc={
    internal:{pageSize:{getWidth:()=>595,getHeight:()=>842}},
    addPage(){pages++},setFont(){},setFontSize(){},
    splitTextToSize(t){return [t]},text(){},getNumberOfPages(){return pages}
  };
  const result=pdf.render(doc,[
    {type:'page-break'},
    {type:'paragraph',text:'Only content'},
    {type:'page-break'}
  ],{fontRegistered:true});
  assert.equal(result.pageCount,1);
});
test('PDF renderer refuses empty selections and unregistered fonts',()=>{
  const doc={internal:{pageSize:{getWidth:()=>595,getHeight:()=>842}},addPage(){},text(){},getNumberOfPages(){return 1}};
  assert.throws(()=>pdf.render(doc,[],{fontRegistered:true}),/Select at least one/);
  assert.throws(()=>pdf.render(doc,[{text:'text'}],{}),/embedded Unicode font/);
});
test('production PDF export is wired to the existing reader sequence, EPUB source and arc illustrations',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.ok(html.includes('vendor/jspdf.umd.min.js'));
  assert.ok(html.includes('publishing-core.js'));
  assert.ok(html.includes('publishing-pdf.js'));
  assert.ok(html.includes("pdfExportOpen('doc',el.dataset.id)"));
  assert.ok(html.includes("pdfExportOpen('arc',el.dataset.id)"));
  assert.ok(html.includes('rdItems().filter(function(it)'));
  assert.ok(html.includes('rdSlice(d,it.h,paras)'));
  assert.ok(html.includes('pdfEpubBlocks(d)'));
  assert.ok(html.includes('pdfArcImage(pg)'));
  assert.ok(html.includes('StoryPublishingCore.parsePageRanges'));
  assert.ok(html.includes('doc.deletePage(page)'));
  assert.ok(html.includes('Choose a TrueType .ttf font file'));
  assert.ok(html.includes('PDF downloaded. It was not uploaded to OneDrive or GitHub.'));
});
console.log('\n'+passed+' publishing architecture checks passed.');
