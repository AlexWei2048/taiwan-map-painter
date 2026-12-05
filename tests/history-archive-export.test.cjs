'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-export-core.js'),C=require('../history-candidate-archive.js');
test('early archive CSV retains null values and distinguishes listed from verified results',()=>{
 const rows=[{office:'legislative',year:1989,county:'金门、马祖',district:'福建省选举区',ballot:'regional',number:1,name:'甲',party:'甲党',listedParty:true,votes:0,share:null,elected:null,reportedElected:true,sourceStatus:'原表待核'},{office:'legislative',year:1989,county:'金门、马祖',district:'福建省选举区',ballot:'regional',number:2,name:'=1+1',votes:null,elected:false,incumbent:null}];
 const csv=E.archiveCsv(rows);const lines=csv.trim().split('\r\n');assert.equal(lines.length,3);assert(lines[0].includes('已核当选'));assert(lines[0].includes('档案表列当选'));assert(lines[1].includes('"0","","","是","原表待核"'));assert(lines[2].includes('"\'=1+1"'));assert(lines[2].includes('"","","","否","","档案资料，待核"'));
});
test('1989 shared constituency exports four candidates exactly once; occupation shares are blank',()=>{
 const rows=C.stagedRecords(require('../sources/history-expansion/legislative-1989-secondary-staging.json'),'legislative',1989);
 const csv=E.archiveCsv(rows),lines=csv.trim().split('\r\n');assert.equal(lines.length,303);assert.equal(lines.filter(l=>l.includes('福建省選舉區')).length,4);assert(rows.filter(r=>r.ballot==='occupation').every(r=>r.share===null));
});