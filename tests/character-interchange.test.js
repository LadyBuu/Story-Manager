'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('js/character-interchange.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const serviceWorker=fs.readFileSync('sw.js','utf8');
const context=vm.createContext({Object,Array,String,JSON,Date,Math});
vm.runInContext(source,context);
const I=context.StoryCharacterInterchange;
function test(name,fn){try{fn();console.log('✓ '+name)}catch(error){console.error('✗ '+name+'\n'+error.stack);process.exitCode=1;}}
test('detects Currents master exports separately from Hollow character transfers',()=>{
 assert.equal(I.detect({type:'master',data:{characters:[],parentChildEdges:[]}}),'currents');
 assert.equal(I.detect({format:'hollow-blades',data:{characters:[],parentChildEdges:[]}}),'hollow');
 assert.equal(I.detect({data:{characters:[],parentChildEdges:[]}}),'');
});
test('loads the interchange adapter before the app and includes it in the offline shell',()=>{
 assert.ok(html.indexOf('js/character-interchange.js')<html.lastIndexOf('<script>'));
 assert.match(html,/function importCurrents\(payload\)/);
 assert.match(html,/StoryCharacterInterchange\.detect\(o\)==='currents'/);
 assert.match(serviceWorker,/js\/character-interchange\.js/);
});
test('normalises Currents identity, appearance and life fields without importing world domains',()=>{
 const result=I.currentsCharacter({id:'c-1',name:'Ada',surname:'Lovelace',gender:'female',birthYear:1815,isDeceased:true,deathYear:1852,deathCauseDetail:'Illness',appearance:{eyes:'brown',height:'tall'},traits:['brave'],features:['scar'],surnameHistory:{birthSurname:'Byron',entries:[{id:'s1',previousSurname:'Byron',surname:'King',year:1835}]},religionId:'ignored'});
 assert.equal(result.character.name,'Ada Lovelace');
 assert.deepEqual(JSON.parse(JSON.stringify(result.character.externalIds)),{currents:'c-1'});
 assert.equal(result.character.deceased,true);assert.equal(result.character.deathCause,'Illness');
 assert.equal(result.character.eyes,'brown');assert.equal(result.character.height,'tall');
 assert.deepEqual(JSON.parse(JSON.stringify(result.character.traits)),['brave']);
 assert.deepEqual(JSON.parse(JSON.stringify(result.character.features)),['scar']);
 assert.equal(result.character.surnameHistory.entries[0].surname,'King');
 assert.equal('religionId' in result.character,false);
});
test('rejects Currents characters without stable IDs or usable names',()=>{
 assert.match(I.currentsCharacter({name:'No ID'}).error,/ID/);
 assert.match(I.currentsCharacter({id:'empty'}).error,/name/);
});
test('matches by persisted Currents ID before considering names',()=>{
 const existing=[{id:'local-1',name:'Renamed Person',externalIds:{currents:'c-1'}}];
 const rows=I.matchCurrentsCharacters([{id:'c-1',name:'Old Name'}],existing);
 assert.equal(rows[0].status,'matched-id');assert.equal(rows[0].existing.id,'local-1');
});
test('does not confuse legacy Hollow extId values with Currents IDs',()=>{
 const rows=I.matchCurrentsCharacters([{id:'shared-id',name:'Different Person'}],[{id:'local',name:'Someone Else',extId:'shared-id'}]);
 assert.equal(rows[0].status,'new');
});
test('matches a unique name but refuses ambiguous duplicate names',()=>{
 const unique=I.matchCurrentsCharacters([{id:'c-1',name:'Ada'}],[{id:'local',name:'Ada'}]);
 assert.equal(unique[0].status,'matched-name');
 const ambiguous=I.matchCurrentsCharacters([{id:'c-2',name:'Ada'}],[{id:'a',name:'Ada'},{id:'b',name:'Ada'}]);
 assert.equal(ambiguous[0].status,'ambiguous');assert.equal(ambiguous[0].include,false);
});
test('repeated source IDs are only imported once',()=>{
 const rows=I.matchCurrentsCharacters([{id:'c-1',name:'Ada'},{id:'c-1',name:'Ada'}],[]);
 assert.equal(rows[0].status,'new');assert.equal(rows[1].status,'duplicate');
});
test('merges only supplied fields and preserves unrelated existing character data',()=>{
 const merged=I.mergeDefined({id:'local',name:'Old',notes:'keep',stats:{int:12,dex:9},externalIds:{hollow:'h-1'}},{name:'New',stats:{int:15},externalIds:{currents:'c-1'}});
 assert.equal(merged.name,'New');assert.equal(merged.notes,'keep');
 assert.deepEqual(JSON.parse(JSON.stringify(merged.stats)),{int:15,dex:9});
 assert.deepEqual(JSON.parse(JSON.stringify(merged.externalIds)),{hollow:'h-1',currents:'c-1'});
});
test('replaces only Currents-derived surname history while preserving Story name-history entries',()=>{
 const merged=I.mergeCurrentsNameHistory({version:1,entries:[{id:'story-entry',from:{display:'Old Name'},to:{display:'New Name'}},{id:'currents-surname-old',from:{last:'A'},to:{last:'B'}}]},{birthSurname:'Byron',entries:[{id:'s-1',previousSurname:'Byron',surname:'King',year:1835}]});
 assert.equal(merged.entries.some(e=>e.id==='story-entry'),true);
 assert.equal(merged.entries.some(e=>e.id==='currents-surname-old'),false);
 assert.equal(merged.entries.find(e=>e.id==='currents-surname-s-1').to.last,'King');
});
test('retains the complete Currents edge payload and stores its source ID separately',()=>{
 const edge=I.currentsEdge({id:'e-1',parentId:'c-1',childId:'c-2',parentType:'legal',parentRole:'mother',startYear:3,endYear:null,status:'ongoing',notes:'adopted'});
 assert.equal(edge.externalIds.currents,'e-1');assert.equal(edge.parentType,'legal');assert.equal(edge.notes,'adopted');
 assert.equal('id' in edge,false);assert.equal(I.currentsEdge({id:'e',parentId:'a',childId:'a'}),null);
});
test('selects every direct social counterpart for selected characters without recursively importing their wider network',()=>{
 const records=[
  {id:'r-1',type:'committed',status:'ongoing',participantA:'c-1',participantB:'c-2',attributes:['married']},
  {id:'r-2',type:'friendship',status:'ongoing',participantA:'c-1',participantB:'c-3',attributes:[]},
  {id:'r-3',type:'friendship',status:'ongoing',participantA:'c-2',participantB:'c-4',attributes:[]}
 ];
 const result=I.expandCurrentsSocialSelection(['c-1'],records);
 assert.deepEqual(JSON.parse(JSON.stringify(result.characterIds)).sort(),['c-1','c-2','c-3']);
 assert.deepEqual(JSON.parse(JSON.stringify(result.relationships.map(x=>x.id))),['r-1','r-2']);
});
test('labels committed marriage as spouse and preserves other social archetypes',()=>{
 assert.equal(I.currentsSocialLabel({type:'committed',attributes:['married']}),'spouse');
 assert.equal(I.currentsSocialLabel({type:'friendship',attributes:[]}),'friend');
 assert.equal(I.currentsSocialLabel({type:'committed',attributes:[]}),'partner');
});
test('Currents import UI and commit path use automatic counterpart selection and persist reciprocal social links',()=>{
 const page=fs.readFileSync('index.html','utf8');
 assert.match(page,/expandCurrentsSocialSelection\(roots,m\.socialRelationships/);
 assert.match(page,/r\.requested=t\.checked;refreshCurrentsSelection\(m\)/);
 assert.match(page,/selectedSocialRelationships/);
 assert.match(page,/currentsRelationship:details/);
 assert.match(page,/externalIds:\{currents:details\.id\}/);
});
console.log('Currents interchange tests complete.');
