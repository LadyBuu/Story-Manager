/* Story Organiser — religious holiday providers
 * Dates are calculated in the Gregorian calendar. Liturgical observances are
 * deliberately kept separate from civil/public-holiday status.
 */
(function(root){
'use strict';
function easterSunday(year){
  var a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return {year:year,month:month,day:day};
}
function addDays(date,amount){
  var d=new Date(Date.UTC(date.year,date.month-1,date.day+amount));
  return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate()};
}
function dateKey(d){return d.year*10000+d.month*100+d.day}
function event(id,title,date,rank,description){
  return {id:'holiday:catholic:'+id+':'+date.year,title:title,kind:'holiday',rule:'dates',occ:[{y:date.year,m:date.month,d:date.day}],note:description||'',source:'generated-holiday',provider:'catholic',observance:rank,publicHoliday:false};
}
function catholic(year){
  if(!(year>=1583&&year<=9999))return [];
  var easter=easterSunday(year),fixed=[
    ['mary-mother-of-god','Mary, the Holy Mother of God',1,1,'solemnity'],
    ['epiphany','The Epiphany of the Lord',1,6,'solemnity'],
    ['joseph','Saint Joseph',3,19,'solemnity'],
    ['annunciation','The Annunciation of the Lord',3,25,'solemnity'],
    ['john-baptist','The Nativity of Saint John the Baptist',6,24,'solemnity'],
    ['peter-paul','Saints Peter and Paul, Apostles',6,29,'solemnity'],
    ['assumption','The Assumption of the Blessed Virgin Mary',8,15,'solemnity'],
    ['all-saints','All Saints',11,1,'solemnity'],
    ['immaculate-conception','The Immaculate Conception of the Blessed Virgin Mary',12,8,'solemnity'],
    ['nativity','The Nativity of the Lord (Christmas)',12,25,'solemnity']
  ];
  var out=fixed.map(function(x){return event(x[0],x[1],{year:year,month:x[2],day:x[3]},x[4],'Roman Catholic liturgical observance. The date may be transferred locally.')});
  [
    ['ash-wednesday','Ash Wednesday',-46,'day'],
    ['palm-sunday','Palm Sunday of the Passion of the Lord',-7,'sunday'],
    ['holy-thursday','Thursday of the Lord’s Supper',-3,'triduum'],
    ['good-friday','Friday of the Passion of the Lord',-2,'triduum'],
    ['holy-saturday','Holy Saturday',-1,'triduum'],
    ['easter','Easter Sunday of the Resurrection of the Lord',0,'solemnity'],
    ['easter-monday','Easter Monday',1,'day'],
    ['ascension','The Ascension of the Lord',39,'solemnity'],
    ['pentecost','Pentecost Sunday',49,'solemnity'],
    ['trinity','The Most Holy Trinity',56,'solemnity'],
    ['corpus-christi','The Most Holy Body and Blood of Christ',60,'solemnity']
  ].forEach(function(x){out.push(event(x[0],x[1],addDays(easter,x[2]),x[3],'Calculated from Gregorian Easter. Some observances are transferred to Sunday by local episcopal conference; civil holiday status varies by country.'))});
  return out.sort(function(a,b){return dateKey(a.occ[0])-dateKey(b.occ[0])});
}
function getYear(provider,year){return provider==='catholic'?catholic(+year):[]}
root.StoryHolidayEngine={easterSunday:easterSunday,addDays:addDays,getYear:getYear,providers:[{id:'catholic',name:'Roman Catholic'}]};
})(window);
