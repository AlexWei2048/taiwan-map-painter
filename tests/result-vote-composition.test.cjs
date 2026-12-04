'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js');
test('vote bar uses votes rather than six-to-one leading areas',()=>{
 const entries=[{party:'甲',name:'甲一',number:1,count:6},{party:'乙',name:'乙一',number:2,count:1},{party:'无党籍',name:'丙',number:3,count:0}];
 const rows=[{party:'甲',name:'甲一',number:1,votes:5126},{party:'乙',name:'乙一',number:2,votes:4761},{party:'无党籍',name:'丙',number:3,votes:113}];
 assert.deepEqual(C.voteLegendComposition(rows,entries).map(s=>s.share.toFixed(2)),['51.26','47.61','1.13']);
});
test('unlisted parties retain their votes as a neutral remainder',()=>{
 const rows=[{party:'甲',votes:20},{party:'乙',votes:10},{party:'丙',votes:70}];
 const result=C.voteLegendComposition(rows,[{party:'甲',count:2},{party:'乙',count:1}]);
 assert.deepEqual(result.map(s=>[s.entry?.party||null,s.share]),[['甲',20],['乙',10],[null,70]]);
 assert.deepEqual(C.voteLegendComposition([],[]),[]);
});
test('same-party candidates stay distinct and no vote is double counted',()=>{
 const rows=[{party:'无党籍',name:'甲',number:1,votes:70},{party:'无党籍',name:'乙',number:2,votes:30}];
 const result=C.voteLegendComposition(rows,[{party:'无党籍',name:'甲',number:1},{party:'无党籍',name:'乙',number:2}]);
 assert.deepEqual(result.map(s=>s.share),[70,30]);
});
