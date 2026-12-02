/* Archive-backed import. Names alone never establish person identity.
 * Original districts are compared by recorded geographic membership, not numbers. */
(function(root){
'use strict';
const norm=(v,n=String)=>n(String(v??'').trim().split('乾').join('\uE000')).replaceAll('\uE000','乾').replaceAll('臺','台').replace(/\s+/g,'');
const families={'台北县':'新北市','桃园县':'桃园市','台中县':'台中市','台南县':'台南市','高雄县':'高雄市'};
const family=c=>families[c]||c;
const merged=new Set(['台中市','台南市','高雄市']);
const countyEpoch=(c,y)=>merged.has(family(c))&&Number(y)<2010?(c.endsWith('县')?'合并前县':'合并前市'):merged.has(family(c))?'合并后市':c==='台北县'||c==='桃园县'?'改制前':c==='新北市'||c==='桃园市'?'改制后':'当届行政区';
const baseTown=(c,t)=>{let x=String(t||'').replace(/[乡镇市区]$/u,'');if(family(c)==='高雄市'&&c==='高雄县'&&x==='三民')x='那玛夏';if(c==='金门县'&&x==='乌丘')x='乌坵';return x};
function townRelation(c,t,referenceCounty,referenceTown){
 if(family(c)!==family(referenceCounty))return '';
 const a=baseTown(c,t),b=baseTown(referenceCounty,referenceTown);
 if(a===b&&a)return t===referenceTown&&c===referenceCounty?'同名行政区':'沿革对应（原名保留）';
 if(family(c)==='台南市'&&(['中区','西区','中区、西区（合并）'].includes(t)&&b==='中西'||['中区','西区','中区、西区（合并）'].includes(referenceTown)&&a==='中西'))return '行政区合并／组成部分（不直接计算增减）';
 return '';
}
function ballot(b){return ['plains','mountain','indigenous'].includes(b)?'minority':b||'regional'}
function candidateMatch(name,aliases,n=String){return aliases.some(a=>norm(name,n)===norm(a,n))}
function candidateRoute(r,n=String){
 const o=r.office,y=r.routeYear||r.year,county=norm(r.county,n),d=norm(r.district,n),name=norm(r.ticketName||r.name,n),b=r.ballot||'regional',num=String(r.number||'');
 const route={office:o,year:y,county:o==='president'||r.listCandidate||/全部地区|全国|全台|台闽地区/.test(county)?'':county,metric:'share',candidateScope:'candidate',level:'county'};
 if(r.listCandidate)return {...route,electorate:'party',metric:'party',candidateScope:'top',note:'名单候选人，无个人得票；地图为政党票／名单席次'};
 if(o==='president')return {...route,candidate:['president',y,num,name].join('|')};
 if(o==='legislative')return {...route,electorate:ballot(b),level:b==='regional'?'district':'county',focus:b==='regional'?d:'',candidate:['legislative',y,b,county,d,num,name].join('|')};
 if(o==='council')return {...route,electorate:ballot(b),level:'district',focus:'district:'+b+'|'+d,candidate:[county,b,d,'',num,name].join('|')};
 if(o==='township'){const town=norm(r.town||r.district,n);return {...route,level:'town',townFocus:town,candidate:[county,b,d,town,num,name].join('|')}}
 return {...route,candidate:[county,b,d,'',num,name].join('|')};
}
function scopeRoster(contest,s,n=String){
 const explicit=Array.isArray(contest.scope_names)?contest.scope_names.map(v=>norm(v,n)).filter(Boolean):[];
 const county=norm(contest.county_name,n),district=norm(contest.district_name,n),b=contest.electorate||'regional';
 const matching=(s.rows||[]).filter(r=>r.level==='town'&&norm(r.county,n)===county&&norm(r.district,n)===district&&(r.electorate||'regional')===b&&r.town);
 const observed=[...new Set(matching.map(r=>norm(r.town,n)))];
 const towns=[...new Set(explicit.length?explicit:observed)];
 const partial=/部分|部分里|具体里|待核|不详/.test(String(contest.scope_label||'')+' '+String(contest.scope_geometry_note||''))||towns.some(t=>(s.contests||[]).some(c=>c!==contest&&c.electorate===contest.electorate&&norm(c.county_name,n)===county&&(c.scope_names||[]).some(x=>norm(x,n)===t)))||towns.some(t=>(s.rows||[]).some(r=>r.level==='town'&&norm(r.county,n)===county&&norm(r.town,n)===t&&(r.electorate||'regional')===b&&norm(r.district,n)!==district));
 return {towns,partial,explicit:explicit.length>0,source:contest.scope_source||contest.source_url||'',county,district};
}
function scopeRelation(a,b){
 if(!a.towns.length||!b.towns.length)return {kind:'范围待核',shared:[]};
 const shared=a.towns.filter(t=>b.towns.some(u=>townRelation(a.county,t,b.county,u)));
 if(!shared.length)return {kind:'不重叠',shared};
 const full=shared.length===a.towns.length&&b.towns.every(t=>a.towns.some(u=>townRelation(a.county,u,b.county,t)));
 return {kind:full&&a.explicit&&b.explicit&&!a.partial&&!b.partial?'乡镇名录一致（细部边界未必一致）':full?'乡镇归属相符（部分里或名录仍待核）':'范围变化／部分重叠',shared};
}
const api={norm,family,countyEpoch,baseTown,townRelation,ballot,candidateMatch,candidateRoute,scopeRoster,scopeRelation};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryCompareImport=api;
})(typeof window==='undefined'?globalThis:window);
