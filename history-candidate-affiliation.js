/* Verified, election-time colour annotations. Official nomination stays unchanged. */
(function(root){
'use strict';
const records=[{
 year:2022,office:'mayor',county:'台北市',name:'黄珊珊',number:8,formalParty:'无党籍',actualParty:'亲民党',
 sources:['https://election.ltn.com.tw/2022/news/breakingnews/4055606','https://www.cna.com.tw/news/aloc/202206110199.aspx','https://news.pts.org.tw/article/630973'],
 checkedAt:'2026-12-11',note:'2022年以无党籍参选，保留亲民党籍；2023年加入民众党的资料不回填2022年。'
}];
function resolve(candidate,context={}){
 const name=String(candidate?.name||'').trim(),party=String(candidate?.party||'').replace(/[“”]/g,'');
 if(!/^无党籍/.test(party))return null;
 const year=Number(context.year),office=context.office,county=context.county;
 const matches=records.filter(r=>r.year===year&&r.office===office&&r.county===county&&r.name===name&&(!candidate.number||Number(candidate.number)===r.number));
 return matches.length===1?matches[0]:null;
}
const api={records,resolve};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryCandidateAffiliation=api;
})(typeof window==='undefined'?{}:window);
