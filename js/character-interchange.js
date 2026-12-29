/* Currents character/family interchange helpers. Pure functions; no app state. */
(function(root){
  'use strict';
  function clone(value){if(value===undefined)return undefined;return JSON.parse(JSON.stringify(value));}
  function own(object,key){return Object.prototype.hasOwnProperty.call(object,key);}
  function text(value){return value==null?'':String(value).trim();}
  function detect(payload){
    if(!payload||typeof payload!=='object')return '';
    var data=payload.data;
    if(payload.type==='master'&&data&&Array.isArray(data.characters)&&Array.isArray(data.parentChildEdges))return 'currents';
    if(payload.format==='hollow-blades'&&data&&Array.isArray(data.characters)&&Array.isArray(data.parentChildEdges))return 'hollow';
    return '';
  }
  function currentsName(source){
    var name=text(source&&source.name),surname=text(source&&source.surname);
    if(!name)return surname;
    if(!surname||name.toLowerCase()===surname.toLowerCase()||name.toLowerCase().slice(-(surname.length+1))===' '+surname.toLowerCase())return name;
    return name+' '+surname;
  }
  function currentsCharacter(source){
    if(!source||typeof source!=='object'||!text(source.id))return {error:'Character is missing its Currents ID.'};
    var name=currentsName(source);
    if(!name)return {error:'Character '+text(source.id)+' has no usable name.'};
    var out={name:name,externalIds:{currents:text(source.id)}};
    ['gender','attraction','birthYear','deathYear','notes','epithet','isLegitimate','traits','features','deathNotes','surnameHistory'].forEach(function(key){if(own(source,key)&&source[key]!==undefined)out[key]=clone(source[key]);});
    if(own(source,'isDeceased'))out.deceased=source.isDeceased===true;
    if(own(source,'deathCauseDetail'))out.deathCause=clone(source.deathCauseDetail);
    else if(own(source,'deathCause'))out.deathCause=clone(source.deathCause);
    var appearance=source.appearance;
    if(appearance&&typeof appearance==='object'){
      ['eyes','hair','skin','height','weight','build','appearanceNotes'].forEach(function(key){if(own(appearance,key)&&appearance[key]!==undefined)out[key]=clone(appearance[key]);});
    }
    return {id:text(source.id),name:name,character:out};
  }
  function nameKey(value){return text(value).toLocaleLowerCase();}
  function matchCurrentsCharacters(incoming,existing){
    var rows=[],byExternal={},byName={},sourceNames={},seenIds={};
    (existing||[]).forEach(function(character){
      var ids=character&&character.externalIds||{},external=text(ids.currents);
      if(external)byExternal[external]=character;
      var key=nameKey(character&&character.name);if(key){if(!byName[key])byName[key]=[];byName[key].push(character);}
    });
    var countedIds={};
    (incoming||[]).forEach(function(source){
      var normalized=currentsCharacter(source);if(normalized.error||countedIds[normalized.id])return;
      countedIds[normalized.id]=1;
      var key=nameKey(normalized.name);sourceNames[key]=(sourceNames[key]||0)+1;
    });
    (incoming||[]).forEach(function(source){
      var normalized=currentsCharacter(source);
      if(normalized.error){rows.push({source:source,error:normalized.error,status:'invalid',include:false});return;}
      if(seenIds[normalized.id]){rows.push({source:source,normalized:normalized,status:'duplicate',include:false});return;}
      seenIds[normalized.id]=1;
      var existingMatch=byExternal[normalized.id]||null;
      if(existingMatch){rows.push({source:source,normalized:normalized,existing:existingMatch,status:'matched-id',include:true});return;}
      var key=nameKey(normalized.name),matches=byName[key]||[];
      if(sourceNames[key]>1||matches.length>1){rows.push({source:source,normalized:normalized,status:'ambiguous',include:false});return;}
      if(matches.length===1){rows.push({source:source,normalized:normalized,existing:matches[0],status:'matched-name',include:true});return;}
      rows.push({source:source,normalized:normalized,status:'new',include:true});
    });
    return rows;
  }
  function mergeObject(target,incoming){
    var out=target&&typeof target==='object'&&!Array.isArray(target)?clone(target):{};
    Object.keys(incoming||{}).forEach(function(key){
      var value=incoming[key];
      if(value===undefined)return;
      if(value&&typeof value==='object'&&!Array.isArray(value)){
        out[key]=mergeObject(out[key],value);
      }else{
        out[key]=clone(value);
      }
    });
    return out;
  }
  function mergeDefined(existing,incoming){
    return mergeObject(existing||{},incoming||{});
  }
  function mergeCurrentsNameHistory(existingHistory,surnameHistory){
    var old=existingHistory&&Array.isArray(existingHistory.entries)?clone(existingHistory.entries):[];
    old=old.filter(function(entry){return !/^currents-surname-/.test(text(entry&&entry.id));});
    var prior=text(surnameHistory&&surnameHistory.birthSurname),incoming=Array.isArray(surnameHistory&&surnameHistory.entries)?surnameHistory.entries:[];
    incoming.forEach(function(entry,index){
      entry=entry||{};
      var previous=text(entry.previousSurname)||prior,next=text(entry.surname);
      if(!next){return;}
      old.push({id:'currents-surname-'+(text(entry.id)||String(index+1)),from:{last:previous},to:{last:next},year:entry.year==null||entry.year===''?null:Number(entry.year),date:null,reason:text(entry.reason)||'surname-change',notes:text(entry.notes),kind:'surname-change'});
      prior=next;
    });
    return {version:1,entries:old};
  }
  function currentsEdge(edge){
    if(!edge||typeof edge!=='object'||!text(edge.id)||!text(edge.parentId)||!text(edge.childId)||text(edge.parentId)===text(edge.childId))return null;
    var out=clone(edge);out.externalIds=Object.assign({},out.externalIds||{},{currents:text(edge.id)});delete out.id;return out;
  }
  function expandCurrentsSocialSelection(rootIds,relationships){
    var roots={},selected={},included=[],seen={};
    (rootIds||[]).forEach(function(id){id=text(id);if(id){roots[id]=1;selected[id]=1;}});
    (relationships||[]).forEach(function(record){
      if(!record||typeof record!=='object')return;
      var a=text(record.participantA),b=text(record.participantB),id=text(record.id);
      if(!id||!a||!b||a===b||(!roots[a]&&!roots[b]))return;
      if(!seen[id]){seen[id]=1;included.push(clone(record));}
      selected[a]=1;selected[b]=1;
    });
    return {characterIds:Object.keys(selected),relationships:included};
  }
  function currentsSocialLabel(record){
    var type=text(record&&record.type).toLowerCase();
    var attrs=record&&Array.isArray(record.attributes)?record.attributes:[];
    if(type==='committed'&&attrs.indexOf('married')!==-1)return 'spouse';
    var labels={committed:'partner',casual_dating:'casual dating',one_night_stand:'one-night stand',friendship:'friend',rivalry:'rival',enmity:'enemy',apprenticeship:'apprentice',mastership:'master',employment:'colleague',guild_membership:'guild member'};
    return labels[type]||type.replace(/_/g,' ');
  }
  root.StoryCharacterInterchange=Object.freeze({detect:detect,currentsName:currentsName,currentsCharacter:currentsCharacter,matchCurrentsCharacters:matchCurrentsCharacters,mergeDefined:mergeDefined,mergeCurrentsNameHistory:mergeCurrentsNameHistory,currentsEdge:currentsEdge,expandCurrentsSocialSelection:expandCurrentsSocialSelection,currentsSocialLabel:currentsSocialLabel});
})(typeof window!=='undefined'?window:globalThis);
