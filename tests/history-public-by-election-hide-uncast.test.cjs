const test=require('node:test'),a=require('node:assert/strict');
const {publicCoverageNote}=require('../history-coverage.js');
const {contests}=require('../assets/history-by-elections.json');
test('public by-election source notes omit archived uncast ballots without losing the cast count',()=>{
 const ids=['by:mayor:1997-03-15:桃園县:all','by:mayor:1984-06-23:新竹市:all','by:council:1982-09-18:新竹市:city-summary'];
 const notes=ids.map(id=>contests.find(x=>x.id===id).source_notes);
 for(const raw of notes){a.match(raw,/已领未投/);a.doesNotMatch(publicCoverageNote(raw),/领未投|領未投|领票未投|領票未投/);}
 a.match(publicCoverageNote(notes[0]),/13个乡镇市区/);
 a.match(publicCoverageNote(notes[1]),/实际投票116,254/);
 a.match(publicCoverageNote(notes[2]),/年统计年报数据吻合/);
});
