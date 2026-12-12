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
  assert.ok(html.includes('else if(/\\.(docx|epub)$/i.test(it.name))'));
  assert.ok(html.includes('else if(/\\.(docx|epub)$/i.test(x.name)'));

  assert.match(html,/function handleFiles\s*\([\s\S]*?sourceType:epub\?'epub':'word'/);
  assert.match(html,/if\(f\.sourceType!==\'epub\'\)h\+=/);
  assert.match(html,/Read-only EPUB source in OneDrive/);
});
test('OneDrive EPUB reader is loaded locally and reads the registered source without write-back',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.ok(html.includes('vendor/epub.min.js'));
  assert.ok(html.includes("gfetch(odPath(od)+'/content')"));
  assert.ok(html.includes("allowScriptedContent:false"));
  assert.ok(html.includes('book.loaded.navigation'));
  assert.ok(html.includes('data-act="read-epub-prev"'));
  assert.ok(html.includes('data-act="read-epub-next"'));
  assert.ok(html.includes('data-change="read-epub-toc"'));
  assert.ok(html.includes('rdEpubDestroy()'));
  assert.ok(html.includes('Read-only EPUB source in OneDrive'));
  const scriptStart=html.indexOf('<script>'),scriptEnd=html.indexOf('</script>',scriptStart);
  const inline=scriptStart>=0&&scriptEnd>scriptStart?html.slice(scriptStart+8,scriptEnd):'';
  assert.ok(inline,'main application script is present');
  assert.doesNotThrow(()=>new vm.Script(inline),'main application JavaScript parses');
  const reader=html.slice(html.indexOf('async function rdEpubRender'),html.indexOf('function rdClose'));
  assert.doesNotMatch(reader,/method:\s*['"]PUT['"]/);
  const sw=fs.readFileSync('sw.js','utf8');
  assert.match(sw,/so-shell-32/);
  assert.ok(sw.includes('vendor/epub.min.js'));
});
console.log('\n'+passed+' publishing architecture checks passed.');
