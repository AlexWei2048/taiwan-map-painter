const test=require('node:test'),a=require('node:assert/strict');
const verify=require('../scripts/check-named-mayor-returns.cjs');
test('1997 and 2001 town mayor returns agree by name and candidate number with the pinned official tuples',async()=>{
 a.deepEqual(await verify(),{scopes:11,towns:103,votes:367,stats:412});
});
