#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../publishing-core.js');
let passed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name)}catch(error){console.error('✗ '+name+'\n'+error.stack);process.exitCode=1}}

test('page selection expands individual pages and ranges to zero-based indices',()=>{
  assert.deepEqual(core.parsePageRanges('1-3, 5, 8-9',10),[0,1,2,4,7,8]);
});
test('page selection sorts requested pages into physical PDF order',()=>{
  assert.deepEqual(core.parsePageRanges('8-9, 1-2',9),[0,1,7,8]);
});
test('page selection rejects empty, malformed and out-of-range input',()=>{
  for(const value of ['', '1,,3', 'one', '0', '1-11']){
    assert.throws(()=>core.parsePageRanges(value,10));
  }
});
test('page selection rejects descending ranges and duplicate or overlapping pages',()=>{
  for(const value of ['4-2','1, 1','1-4, 4-6']){
    assert.throws(()=>core.parsePageRanges(value,10));
  }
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
test('publishing storage contract keeps books, progress and local destinations in a separate database',()=>{
  assert.equal(core.DB.name,'story-organiser-publishing');
  assert.deepEqual(core.DB.stores,{books:'books',progress:'progress',settings:'settings'});
  assert.equal(core.DB.version,1);
});
test('existing reader exposes the sequence and arc-page attachment points needed by story publishing',()=>{
  const html=fs.readFileSync('index.html','utf8');
  assert.match(html,/function rdItemsBase\s*\(/);
  assert.match(html,/var def=rdDefault\(\), pr=proj\(\), seq=pr&&pr\.readSeq/);
  assert.match(html,/return rdAttachPages\(out\)/);
  assert.match(html,/function rdAttachPages\s*\(/);
  assert.match(html,/arcNormalizePages\(a\)/);
  assert.match(html,/function rdSlice\s*\(/);
});
console.log('\n'+passed+' publishing architecture checks passed.');
