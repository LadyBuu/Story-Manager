(function(global){
'use strict';
global.StoryCalendarEngine={create:function(deps){
var proj=deps.proj, esc=deps.esc;
var CAL={greg:true,months:[],wk:[],start:0,leapC:0,leapK:0,leapOff:0,nm:12,maxd:31,sig:'',ys:[0,0],avg:365,R:null,map:null,ins:{},mc:{}};
var MONTHS={january:1,jan:1,february:2,feb:2,march:3,mar:3,april:4,apr:4,may:5,june:6,jun:6,july:7,jul:7,august:8,aug:8,september:9,sep:9,sept:9,october:10,oct:10,november:11,nov:11,december:12,dec:12};
var WEEKDAYS_GREG=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function reEsc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function syncCal(){
  var pr=proj(), c=pr&&pr.calendar, sig=c&&c.months&&c.months.length?JSON.stringify(c):'greg';
  if(CAL.sig===sig&&CAL.R)return;
  CAL.sig=sig;CAL.ys=[0,0];
  var names=[],map={},wk;
  if(sig==='greg'){
    CAL.greg=true;CAL.nm=12;CAL.maxd=31;CAL.months=[];CAL.ins={};CAL.mc={};
    names=['January','February','March','April','May','June','July','August','September','October','November','December'];
    Object.keys(MONTHS).forEach(function(k){map[k]=MONTHS[k]});
    wk=WEEKDAYS_GREG;CAL.start=0;CAL.avg=365.2425;
  }else{
    CAL.greg=false;
    CAL.months=c.months.map(function(m){return {name:String(m.name||'Month'),days:Math.max(1,parseInt(m.days,10)||30),leapDays:Math.max(0,parseInt(m.leapDays,10)||0),leapOnly:!!m.leapOnly}});
    CAL.nm=CAL.months.length;
    CAL.maxd=Math.max.apply(null,CAL.months.map(function(m){return m.days+m.leapDays}));
    names=CAL.months.map(function(m){return m.name});
    var norm=function(s){return s.toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[,.]/g,' ').replace(/\s+/g,' ').trim()}, extra=[];
    CAL.ins={};CAL.mc={};
    Object.keys(c.ins||{}).forEach(function(k){
      var yy=+k;if(!(yy>=1))return;
      var arr=(c.ins[k]||[]).map(function(x){return {id:+x.id||0,after:+x.after||0,name:String(x.name||'Leap month'),days:Math.max(1,Math.min(99,parseInt(x.days,10)||30))}}).filter(function(x){return x.id});
      if(arr.length){CAL.ins[yy]=arr;arr.forEach(function(x){CAL.maxd=Math.max(CAL.maxd,x.days);extra.push(x.name)})}
    });
    names.forEach(function(n,i){map[norm(n)]=i+1});
    extra.forEach(function(n){var kk=norm(n);if(!map[kk])map[kk]=-1});
    wk=(c.weekdays&&c.weekdays.length?c.weekdays:WEEKDAYS_GREG).map(String);
    CAL.start=((parseInt(c.startWeekday,10)||0)%wk.length+wk.length)%wk.length;
    CAL.leapC=Math.max(0,parseInt(c.leapC,10)||0);CAL.leapK=Math.max(0,parseInt(c.leapK,10)||0);CAL.leapOff=parseInt(c.leapOff,10)||0;
    var tot=0,cy=Math.max(CAL.leapC,1);for(var y=1;y<=cy;y++)tot+=yearLen(y);CAL.avg=tot/cy;
  }
  MONTH_NAMES.length=0;MONTH_NAMES.push('');names.forEach(function(n){MONTH_NAMES.push(n)});
  WEEKDAYS.length=0;wk.forEach(function(n){WEEKDAYS.push(n)});
  var keys=Object.keys(map).sort(function(a,b){return b.length-a.length}).map(reEsc), src=keys.join('|');
  CAL.map=map;
  CAL.R={a:new RegExp('^(\\d{1,2})(?:st|nd|rd|th)? (?:of )?('+src+') (\\d{3,4})$'),b:new RegExp('^('+src+') (\\d{1,2})(?:st|nd|rd|th)? (\\d{3,4})$'),c:new RegExp('^('+src+') (\\d{3,4})$')};
}
function isLeapY(y){if(CAL.greg)return y%4===0&&(y%100!==0||y%400===0);return CAL.leapC>0&&CAL.leapK>0&&(((CAL.leapK*y+CAL.leapOff)%CAL.leapC)+CAL.leapC)%CAL.leapC<CAL.leapK}
function normM(s){return String(s).toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[,.]/g,' ').replace(/\s+/g,' ').trim()}
function monthsOf(y){
  var i,l;
  if(CAL.greg){l=[];for(i=1;i<=12;i++)l.push({id:i,name:MONTH_NAMES[i],days:dim(y,i)});return l}
  if(CAL.mc[y])return CAL.mc[y];
  var out=[],lp=isLeapY(y),b;
  for(i=0;i<CAL.months.length;i++){b=CAL.months[i];if(b.leapOnly&&!lp)continue;out.push({id:i+1,name:b.name,days:b.days+(lp?b.leapDays:0)})}
  (CAL.ins[y]||[]).forEach(function(x){
    var at=0,j;
    if(x.after){
      for(j=0;j<out.length;j++)if(out[j].id===x.after){at=j+1;break}
      if(!at&&x.after<100){for(j=0;j<out.length;j++)if(out[j].id<100&&out[j].id<x.after)at=j+1}
    }
    while(out[at]&&out[at].ins&&out[at].anc===x.after)at++;
    out.splice(at,0,{id:x.id,name:x.name,days:x.days,ins:true,anc:x.after});
  });
  return (CAL.mc[y]=out);
}
function nmOf(y){return CAL.greg?12:monthsOf(y).length}
function mname(y,m){if(CAL.greg)return MONTH_NAMES[m]||'';var e=monthsOf(y)[m-1];return e?e.name:''}
function monthOrd(y,name){var n=normM(name),l=monthsOf(y);for(var i=0;i<l.length;i++)if(normM(l[i].name)===n)return i+1;return 0}
function ordId(y,id){if(CAL.greg)return id>=1&&id<=12?id:0;var l=monthsOf(y);for(var i=0;i<l.length;i++)if(l[i].id===id)return i+1;return 0}
function idOrd(y,m){if(CAL.greg)return m;var e=monthsOf(y)[m-1];return e?e.id:0}
function idName(y,id){var o=ordId(y,id);if(o)return mname(y,o);return CAL.greg?(MONTH_NAMES[id]||'?'):((CAL.months[id-1]||{}).name||'?')}
function monthOptsHtml(y,sel){
  var l=y?monthsOf(y):CAL.greg?monthsOf(2001):CAL.months.map(function(b,i){return {id:i+1,name:b.name,lo:b.leapOnly}});
  if(!y&&!CAL.greg){var have={};l.forEach(function(e){have[normM(e.name)]=1});Object.keys(CAL.ins).forEach(function(k){CAL.ins[k].forEach(function(x){if(!have[normM(x.name)]){have[normM(x.name)]=1;l=l.concat([{id:x.id,name:x.name,ins:true,yr:k}])}})})}
  return l.map(function(e){return '<option value="'+esc(e.name)+'"'+(sel===e.name?' selected':'')+'>'+esc(e.name)+(e.lo?' (leap years)':'')+(e.ins?' (leap month'+(e.yr?' in '+e.yr:'')+')':'')+'</option>'}).join('');
}
function yearLen(y){if(CAL.greg)return isLeapY(y)?366:365;var n=0,l=monthsOf(y);for(var i=0;i<l.length;i++)n+=l[i].days;return n}
function yearStart(y){if(y<1)return 0;for(var k=CAL.ys.length-1;k<y;k++)CAL.ys[k+1]=CAL.ys[k]+yearLen(k);return CAL.ys[y]}
function dayCount(y,m,d){var n=yearStart(y);for(var i=1;i<m;i++)n+=dim(y,i);return n+(d-1)}
function autoKey(text){
  syncCal();
  var t=(text||'').trim().toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[,.]/g,' ').replace(/\s+/g,' ').trim(), m, y, mo=0, da=0, mn='', hasDay=false;
  if(!t)return null;
  if((m=/^(\d{3,4})-(\d{1,2})-(\d{1,2})$/.exec(t))){y=+m[1];mo=+m[2];da=+m[3];hasDay=true}
  else if((m=CAL.R.a.exec(t))){da=+m[1];mn=m[2];y=+m[3];hasDay=true}
  else if((m=CAL.R.b.exec(t))){mn=m[1];da=+m[2];y=+m[3];hasDay=true}
  else if((m=CAL.R.c.exec(t))){mn=m[1];y=+m[2]}
  else if((m=/^(\d{3,4})$/.exec(t))){y=+m[1]}
  else return null;
  if(mn){mo=CAL.greg?CAL.map[mn]:monthOrd(y,mn);if(!mo)return null}
  if(y<100||y>9999||!Number.isInteger(y))return null;
  if(mo){if(mo<1||mo>nmOf(y))return null;if(hasDay&&(da<1||da>dim(y,mo)))return null}
  else if(da)return null;
  return y*10000+mo*100+da;
}
var MONTH_NAMES=['','January','February','March','April','May','June','July','August','September','October','November','December'];
function canonDate(text){var k=autoKey(text);if(k==null)return null;var y=Math.floor(k/10000),mo=Math.floor(k/100)%100,da=k%100;return (da?da+' ':'')+(mo?mname(y,mo)+' ':'')+y}
function dateParts(text){var k=autoKey(text);if(k==null)return {d:'',m:'',y:''};return {d:k%100||'',m:Math.floor(k/100)%100||'',y:Math.floor(k/10000)}}
var WEEKDAYS=WEEKDAYS_GREG.slice();
function dim(y,m){
  if(CAL.greg){var l=isLeapY(y);return [31,l?29:28,31,30,31,30,31,31,30,31,30,31][m-1]||0}
  var e=monthsOf(y)[m-1];return e?e.days:0;
}
function wdayOf(y,m,d){
  if(CAL.greg){var dt=new Date(0);dt.setUTCFullYear(y,m-1,d);return dt.getUTCDay()}
  var n=WEEKDAYS.length;return (((dayCount(y,m,d)+CAL.start)%n)+n)%n;
}

function walkDays(sv,ev,fn,limit){
  if(!sv||!ev)return 0;
  var y=+sv.y,o=ordId(y,+sv.m),d=+sv.d,ey=+ev.y,eo=ordId(ey,+ev.m),ed=+ev.d;
  if(!o||!eo||d<1||d>dim(y,o)||ed<1||ed>dim(ey,eo))return 0;
  var len=WEEKDAYS.length,wd=wdayOf(y,o,d),i=0,g=0,end=ey*10000+eo*100+ed,max=limit||20000;
  while(g++<max){
    var key=y*10000+o*100+d;if(key>end)break;
    fn(y,o,d,wd,key,i++);
    d++;if(d>dim(y,o)){d=1;o++;if(o>nmOf(y)){o=1;y++}}
    wd=(wd+1)%len;
  }
  return i;
}
function schoolEndDate(start,n,restDays,breaks){
  if(!start||!n||!ordId(+start.y,+start.m)||+start.d<1||+start.d>dim(+start.y,ordId(+start.y,+start.m)))return null;
  var rest={},bk=breaks||[],y=+start.y,o=ordId(y,+start.m),d=+start.d,wd=wdayOf(y,o,d),count=0,g=0,len=WEEKDAYS.length;
  (restDays||[]).forEach(function(w){rest[w]=1});
  while(g++<3000){
    var key=y*10000+o*100+d,inBreak=bk.some(function(b){return key>=b[0]&&key<=b[1]});
    if(!rest[wd]&&!inBreak&&++count>=n)return {y:y,m:idOrd(y,o),d:d};
    d++;if(d>dim(y,o)){d=1;o++;if(o>nmOf(y)){o=1;y++}}
    wd=(wd+1)%len;
  }
  return null;
}
function nthDay(y,m,n,wd){
  var days=dim(y,m),len=WEEKDAYS.length;if(!days||!len)return 0;
  if(+n<0){var lw=wdayOf(y,m,days);return days-(((lw-wd)%len)+len)%len}
  var d=1+(((wd-wdayOf(y,m,1))%len)+len)%len+(n-1)*len;
  return d>days?0:d;
}
function spanKeys(it,sy){
  if(!it.em||!it.ed)return null;
  var so=ordId(sy,it.m);if(!so)return null;
  var ey=(it.em*100+it.ed<it.m*100+it.d)?sy+1:sy,eo=ordId(ey,it.em);if(!eo)return null;
  return [sy*10000+so*100+it.d,ey*10000+eo*100+it.ed];
}
function spanDays(y,m,d,ey,em,ed){
  y=+y;m=+m;d=+d;ey=+ey;em=+em;ed=+ed;
  if(!(y>=1)||!m||!d||!(ey>=1)||!em||!ed)return 0;
  var so=ordId(y,m),eo=ordId(ey,em);if(!so||!eo||d>dim(y,so)||ed>dim(ey,eo))return 0;
  var n=dayCount(ey,eo,ed)-dayCount(y,so,d)+1;return n>0?n:0;
}
function inYears(it,yr){return (!it.y0||yr>=it.y0)&&(!it.y1||yr<=it.y1)}
function itemInYear(it,y){
  if(it.rule==='dates')return (it.occ||[]).some(function(o){var end=+o.ey||((o.em&&o.em*100+o.ed<o.m*100+o.d)?+o.y+1:+o.y);return y>=+o.y&&y<=end});
  if(it.rule==='nth')return inYears(it,y);
  var wraps=!!(it.em&&(it.em*100+it.ed<it.m*100+it.d));return !!(inYears(it,y)||(wraps&&inYears(it,y-1)));
}
function itemOn(it,y,m,d){
  var k=y*10000+m*100+d;
  if(it.rule==='dates')return (it.occ||[]).some(function(o){var os=ordId(+o.y,+o.m);if(!os)return false;var s=o.y*10000+os*100+o.d,end=s;if(o.ey){var oe=ordId(+o.ey,+o.em);end=oe?o.ey*10000+oe*100+o.ed:s}return k>=s&&k<=end});
  if(it.rule==='nth'){var os=ordId(y,it.m);if(!os||os!==m)return false;var nd=nthDay(y,os,it.n,it.wd);return !!nd&&d===nd&&inYears(it,y)}
  if(!it.em)return inYears(it,y)&&ordId(y,it.m)===m&&d===it.d;
  var r,sy;for(sy=y-1;sy<=y;sy++){if(!inYears(it,sy))continue;r=spanKeys(it,sy);if(r&&k>=r[0]&&k<=r[1])return true}
  return false;
}
function resolveTermSchedules(dayInfo,getCharacter){
  var out=[],seen={};
  if(!dayInfo||typeof getCharacter!=='function')return out;
  (dayInfo.all||[dayInfo]).forEach(function(day){
    if(!day||day.kind!=='t'||!day.term)return;
    (day.term.scheduleRefs||[]).forEach(function(ref){
      if(!ref||!ref.charId||!ref.scheduleId)return;
      var key=String(ref.charId)+'|'+String(ref.scheduleId),c=getCharacter(ref.charId);
      if(!c)return;
      var a=(c.schedules||[]).find(function(item){return item&&item.id===ref.scheduleId});
      if(!a)return;
      var found=seen[key];
      if(found){if(found.terms.indexOf(day.term)<0)found.terms.push(day.term);return}
      found={charId:ref.charId,scheduleId:ref.scheduleId,character:c,schedule:a,terms:[day.term]};
      seen[key]=found;out.push(found);
    });
  });
  return out;
}
function weekdayNumber(weekdayNames,index){
  var name=String((weekdayNames||[])[index]||'').trim().toLowerCase();
  var days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
  var short=['mon','tue','wed','thu','fri','sat','sun'];
  var n=days.indexOf(name);
  if(n<0)n=short.indexOf(name);
  return n<0?0:n+1;
}
return {resolveTermSchedules:resolveTermSchedules,weekdayNumber:weekdayNumber,spanDays:spanDays,itemInYear:itemInYear,itemOn:itemOn,walkDays:walkDays,schoolEndDate:schoolEndDate,nthDay:nthDay,spanKeys:spanKeys,CAL:CAL,MONTHS:MONTHS,WEEKDAYS_GREG:WEEKDAYS_GREG,MONTH_NAMES:MONTH_NAMES,WEEKDAYS:WEEKDAYS,reEsc:reEsc,syncCal:syncCal,isLeapY:isLeapY,normM:normM,monthsOf:monthsOf,nmOf:nmOf,mname:mname,monthOrd:monthOrd,ordId:ordId,idOrd:idOrd,idName:idName,monthOptsHtml:monthOptsHtml,yearLen:yearLen,yearStart:yearStart,dayCount:dayCount,autoKey:autoKey,canonDate:canonDate,dateParts:dateParts,dim:dim,wdayOf:wdayOf};
}};
})(window);
