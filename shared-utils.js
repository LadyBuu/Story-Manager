/* Pure helpers shared by the story and calendar entry points. */
(function(root){
'use strict';
root.StorySharedUtils=Object.freeze({
  getPath: function(o,path){var p=path.split('.'),t=o;for(var i=0;i<p.length;i++){if(t==null)return undefined;t=t[p[i]]}return t},
  slugOf: function(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')},
  ordinal: function(n){var t=n%100;if(t>=11&&t<=13)return n+'th';return n+({1:'st',2:'nd',3:'rd'}[n%10]||'th')},
  dayWord: function(n){return n+' day'+(n===1?'':'s')},
  kY: function(k){return Math.floor(k/10000)},
  kO: function(k){return Math.floor(k/100)%100},
  kD: function(k){return k%100},
  inYrs: function(it,yr){return (!it.y0||yr>=it.y0)&&(!it.y1||yr<=it.y1)}
});
})(typeof window!=='undefined'?window:this);
