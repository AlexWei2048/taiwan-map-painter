const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('Lin Hengsheng first announcement matches the printed registration without changing votes or roster',async()=>{
 const d=await (await fetcher('sources/history-expansion/national-assembly-1991-list-text-review.json')).json();
 const nom=d.officialNationalNominationEvidence.records[44],off=d.officialNationalWinnerEvidence.records[44];
 a.equal(nom.candidateName,'林恒生');a.equal(nom.initialAnnouncementName,'林恒生');a.equal(off.candidateName,'林恒生');
 a.equal(nom.previousUnverifiedNameText,'林恆生');a.equal(off.nominationRank,null);a.equal(off.votes,null);a.equal(off.elected,true);
 const out=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher), q=out.all.officialListWinnerEvidence;
 a.equal(q.winners,100);a.equal(q.verifiedNominationRanks,160);a.equal(q.retainedOrthographicVariants,1);
 const mirror=await (await fetcher(d.officialNationalWinnerEvidence.sourcePath)).json();a.equal(mirror.records[44].name,'林恒生');
});
