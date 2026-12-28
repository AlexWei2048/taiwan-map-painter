'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
// The published five-city mayor audit closed over the original national snapshot.
// Only the independently verified Yunlin council candidate's official-name expansion
// may reconstruct that immutable snapshot; every other byte must still hash exactly.
function assertHistorySHA(bytes,history,expected){
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex'),actual=digest(bytes);
 if(actual===expected)return;
 assert.equal(expected,'9ac37179a387a52deccdb828dd44c2e3190c48cd731173a5cdbf83c0b844793a');
 assert.equal(actual,'ad8016dc4824eeefac94061d94d36f014b1c15b39cf841cef81615184a2029dc');
 const candidate={candidacy_id:'council:10009:07:001',candidate_id:'council:10009:07:001',contest_id:'council:10009:07',ballot_number:'2',candidate_name:'吕佶娜 Aniu‧Wuhsin',candidate_name_official:'呂佶娜 Aniu‧Wuhsin',gender:'女',incumbent_at_election:false,party_id:null,party_name:'中国国民党',party_name_official:'中国国民党',votes:341,vote_share:50.220913,elected_official:true,elected_mark:'*'};
 assert.deepEqual(history.candidacies.filter(c=>c.candidacy_id===candidate.candidacy_id),[candidate]);
 const text=bytes.toString('utf8'),from='"candidate_name_official": "呂佶娜 Aniu‧Wuhsin"',to='"candidate_name_official": "呂佶娜"';
 assert.equal(text.split(from).length,2);assert.equal(digest(Buffer.from(text.replace(from,to),'utf8')),expected);
}
module.exports={assertHistorySHA};
