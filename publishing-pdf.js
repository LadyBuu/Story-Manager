(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.StoryPdfRenderer=factory();
})(typeof window!=='undefined'?window:this,function(){
  'use strict';

  function registerFont(doc,base64,options){
    options=options||{};
    if(!doc||typeof doc.addFileToVFS!=='function'||typeof doc.addFont!=='function')throw new Error('A jsPDF document is required.');
    if(typeof base64!=='string'||!base64.trim())throw new Error('A Unicode TrueType font is required before PDF rendering.');
    var file=options.fileName||'StorySans.ttf',family=options.family||'StorySans';
    doc.addFileToVFS(file,base64);
    doc.addFont(file,family,'normal');
    if(options.boldFile&&options.boldBase64){
      doc.addFileToVFS(options.boldFile,options.boldBase64);
      doc.addFont(options.boldFile,family,'bold');
    }
    doc.__storyPdfBoldRegistered=!!(options.boldFile&&options.boldBase64);
    return family;
  }

  function render(doc,blocks,options){
    options=options||{};
    if(!doc||typeof doc.text!=='function'||typeof doc.addPage!=='function')throw new Error('A jsPDF document is required.');
    if(!Array.isArray(blocks)||!blocks.length)throw new Error('Select at least one item to export.');
    var family=options.fontFamily||'StorySans';
    if(options.requireEmbeddedFont!==false&&!options.fontRegistered)throw new Error('The embedded Unicode font has not been registered.');
    var page=doc.internal.pageSize, width=page.getWidth(),height=page.getHeight();
    var margin=options.margin==null?54:options.margin, maxWidth=width-margin*2;
    var y=margin, bottom=height-margin, lineGap=options.lineGap||1.42, pageHasContent=false;
    var bodySize=options.fontSize||11, titleSize=options.titleSize||22;
    function pageBreak(){if(pageHasContent){doc.addPage();y=margin;pageHasContent=false}}
    function ensure(h){if(y+h>bottom)pageBreak()}
    function textBlock(text,size,style,spaceAfter){
      text=String(text==null?'':text).replace(/\\r/g,'').trim();
      if(!text)return;
      var useStyle=style==='bold'&&doc.__storyPdfBoldRegistered?'bold':'normal';
      doc.setFont(family,useStyle);doc.setFontSize(size);
      var lines=doc.splitTextToSize(text,maxWidth),step=size*lineGap;
      lines.forEach(function(line){ensure(step);doc.text(line,margin,y);y+=step;pageHasContent=true});
      y+=spaceAfter==null?size*.45:spaceAfter;
    }
    blocks.forEach(function(block,index){
      block=block||{};
      if(block.type==='page-break'){if(index<blocks.length-1)pageBreak();return}
      if(block.type==='image'){
        if(!block.dataUrl) return;
        var iw=Number(block.width)||maxWidth,ih=Number(block.height)||240,scale=Math.min(1,maxWidth/iw, (bottom-margin)/ih);
        iw*=scale;ih*=scale;ensure(ih+18);
        doc.addImage(block.dataUrl,block.format||'JPEG',margin+(maxWidth-iw)/2,y,iw,ih);
        y+=ih+18;pageHasContent=true;return;
      }
      if(block.type==='title'){
        textBlock(block.text,titleSize,'normal',18);return;
      }
      if(block.type==='heading'){
        textBlock(block.text,block.level===1?17:block.level===2?14:12,'bold',8);return;
      }
      if(block.type==='caption'){
        textBlock(block.text,9,'normal',8);return;
      }
      textBlock(block.text,bodySize,'normal',bodySize*.65);
    });
    return {pageCount:doc.getNumberOfPages(),width:width,height:height};
  }

  return {registerFont:registerFont,render:render};
});
