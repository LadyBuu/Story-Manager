(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.StoryPublishingCore=factory();
})(typeof window!=='undefined'?window:this,function(){
  'use strict';

  var SUPPORTED_SOURCE_TYPES={docx:'word',epub:'epub'};

  function sourceType(name){
    var match=/\.([^.\\/]+)$/.exec(String(name||'').trim());
    var ext=match?match[1].toLowerCase():'';
    return SUPPORTED_SOURCE_TYPES[ext]||'';
  }

  function isReadOnlySource(name){return sourceType(name)==='epub'}

  function parsePageRanges(input,pageCount){
    var total=Number(pageCount);
    if(!Number.isInteger(total)||total<1)throw new Error('The PDF page count must be a positive integer.');
    var raw=String(input==null?'':input).trim();
    if(!raw)throw new Error('Enter at least one page number or range.');
    var seen=Object.create(null),pages=[];
    raw.split(',').forEach(function(part){
      var token=part.trim(),match=/^(\d+)(?:\s*-\s*(\d+))?$/.exec(token);
      if(!match)throw new Error('Invalid page selection: "'+token+'". Use numbers and ranges such as 1-8, 12-15.');
      var first=Number(match[1]),last=match[2]==null?first:Number(match[2]);
      if(first<1||last<1)throw new Error('PDF page numbers start at 1.');
      if(last<first)throw new Error('Page ranges must run forwards: "'+token+'".');
      if(last>total)throw new Error('Page '+last+' is outside this PDF, which has '+total+' pages.');
      for(var page=first;page<=last;page++){
        if(seen[page])throw new Error('Page '+page+' is selected more than once.');
        seen[page]=true;
        pages.push(page-1);
      }
    });
    pages.sort(function(a,b){return a-b});
    return pages;
  }

  function formatPageRanges(indices){
    var sorted=(indices||[]).map(Number).filter(function(n){return Number.isInteger(n)&&n>=0;});
    sorted=Array.from(new Set(sorted)).sort(function(a,b){return a-b});
    if(!sorted.length)return '';
    var groups=[],start=sorted[0],last=start;
    for(var i=1;i<sorted.length;i++){
      if(sorted[i]===last+1){last=sorted[i];continue}
      groups.push(start===last?String(start+1):(start+1)+'-'+(last+1));
      start=last=sorted[i];
    }
    groups.push(start===last?String(start+1):(start+1)+'-'+(last+1));
    return groups.join(', ');
  }

  function capabilities(env){
    env=env||{};
    var secure=env.isSecureContext===true;
    return {
      indexedDB:!!env.indexedDB,
      directoryPicker:secure&&typeof env.showDirectoryPicker==='function',
      blobDownload:!!(env.Blob&&env.URL&&typeof env.URL.createObjectURL==='function')
    };
  }

  return {
    sourceType:sourceType,
    isReadOnlySource:isReadOnlySource,
    parsePageRanges:parsePageRanges,
    formatPageRanges:formatPageRanges,
    capabilities:capabilities
  };
});
