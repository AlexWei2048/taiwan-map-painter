// node sources/history-expansion/research/1993-taichung-na-d3-registration-scope/verify.cjs
const a=require("node:assert/strict");
const e=require("./evidence.json");
const base=require("../../national-assembly-by-elections-staging.json");
const cross=require("../../national-assembly-1991-1996-regional-scope-crosswalk.json");
const b=base.records.find(o=>o.date===e.contest.date&&o.county===e.contest.county&&o.district===e.contest.district);
a.ok(b);
const reg=e.registration;
a.equal((Date.parse(reg.close_date)-Date.parse(reg.open_date))/86400000+1,reg.day_count);
a.equal(reg.day_count,5);
a.equal(b.seats,2);
a.equal(e.scope.originalRegularSeats,4);
a.deepEqual([...b.towns].sort(),[...e.scope.townNames].sort());
const cr=cross["districts"].find(d=>d.county===e.contest.county&&d.number===3);
a.deepEqual([...cr.official1991OriginalScope.townNames].sort(),[...e.scope.townNames].sort());
a.ok(!e.scope.geometryVerified&&e.noCandidateOrVoteChanges);
console.log("6 matched towns against both baselines; 5 registration days; regular and by-election seats kept separate");
