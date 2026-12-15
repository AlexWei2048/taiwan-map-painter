const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-observation-core.js');
test('Election rate uses known legal candidate and elected counts only',()=>{
 assert.equal(C.overviewElectionRate({candidateCount:177,electedCount:34}),34/177*100);
 for(const m of [{candidateCount:0,electedCount:0},{candidateCount:5,electedCount:null},{candidateCount:2,electedCount:3},{candidateCount:10,electedCount:3,partial:{electedCount:'partial'}},{candidateCount:10,electedCount:3,hidePeopleMetrics:true}])assert.equal(C.overviewElectionRate(m),null);
 assert.equal(C.overviewElectionRate({candidateCount:5,electedCount:0}),0);
});
test('Ballot colors differ and executive races have no regional ballot label',()=>{
 assert.equal(new Set(['regional','party','plains','mountain'].map(b=>C.overviewBallotColor('legislative',b))).size,4);
 for(const o of ['mayor','president','governor'])assert.equal(C.overviewBallotLabel(o,'regional',2024),'');
 assert.equal(C.overviewBallotLabel('township','regional',2022),'乡镇市长');
 assert.equal(C.overviewBallotLabel('legislative','party',2004),'旧制席次计算票');
});
test('Party trends retain years and explicit zero without filling missing values or mixing regimes',()=>{
 const meta=(y,b)=>[String(y),'立法机构民代','定期选举',b,'所有县市','所有县市',y+'-01-01','已收录资料'];
 const a=meta(2024,'party'),b=meta(2020,'party'),c=meta(2016,'party'),d=meta(2004,'party'),e=meta(2024,'regional');
 const rows=[a,b,c,d,e],p=(m,name,v,s)=>[...m,name,100,v,1,1,s,'100.00'];
 const g=C.overviewPartyTrendGroups(rows,[p(a,'甲党','50.00','60.00'),p(b,'甲党','30.00',null),p(b,'乙党','0.00','0.00'),p(d,'甲党','40','50'),p(e,'甲党','20','30')],'legislative');
 assert.equal(g.length,3);
 const modern=g.find(x=>x.key==='party|');assert.deepEqual(modern.rows.map(r=>r.year),[2016,2020,2024]);
 assert.equal(modern.rows[0].vote['甲党'],undefined);assert.equal(modern.rows[1].seat['甲党'],null);assert.equal(modern.rows[1].vote['乙党'],0);assert.equal(modern.rows[2].vote['甲党'],50);assert.equal(modern.rows[2].vote['乙党'],undefined);
});
