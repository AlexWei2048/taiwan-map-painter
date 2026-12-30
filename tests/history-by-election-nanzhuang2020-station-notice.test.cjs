const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../history-by-election-core.js'),a=require('../assets/history-by-elections.json'),proof=require('../reports/research-handoffs/20261228-open650-nanzhuang-notice-replay.json');
const id='by:township:2020-03-21:苗栗县:南庄鄉',tid='by:township:2020-05-16:苗栗县:銅鑼鄉';
test('南庄2020签章设所公告仅增加现有结果的可复核原件链接及9项公告辖村，不生成结果或地图',()=>{
 assert.deepEqual(core.validate(a),[]);
 const c=a.contests.find(x=>x.id===id),t=a.contests.find(x=>x.id===tid),notice=c.town_scope_notice;
 assert.equal(c.town_scope_source,notice.source);assert.deepEqual(notice,proof.additionalNotice);
 assert.deepEqual(notice.announcedAssignments.map(r=>[r.station,r.village,r.scopeAsPrinted,r.page,r.tableRow]),['東村','西村','南江村','田美村','獅山村','南富村','員林村','蓬萊村','東河村'].map((v,i)=>[String(i+1),v,'全村',1,i+1]));
 assert.equal(notice.documentNumber,'苗縣選一字第1093150034號');assert.equal(notice.issueDate,'2020-02-16');
 assert.equal(notice.sourceSha256,'1213a6958e202d20d862d695172df44c34ef4678b0a5a59f903194b4dedd4893');
 assert.deepEqual([notice.actualElectionDayMappingVerified,notice.geometryCertified,notice.originalReturnsObtained],[false,false,false]);assert.equal(c.geometry,null);
 assert.deepEqual(c.candidates,proof.existingNotices[0].existingCandidates);assert.deepEqual(c.turnout,proof.existingNotices[0].existingTurnout);
 assert.deepEqual(t.candidates,proof.existingNotices[1].existingCandidates);assert.deepEqual(t.turnout,proof.existingNotices[1].existingTurnout);
 assert.equal(t.candidates.find(x=>x.number===3).gender,null);assert.equal(proof.closureApproved,false);assert.equal(proof.freezeApproved,false);
 assert.deepEqual(proof.remainingCore.map(x=>x.taskId).sort(),[id+'#primary-source',tid+'#primary-source',tid+'#gender'].sort());
 assert.deepEqual(proof.remainingVillage.map(x=>x.id).sort(),['village:'+id,'village:'+tid].sort());
 // Preserve all 173 prior production objects and source metadata byte-for-byte after excluding scoped proven additions.
 const old=require('./helpers/legislative-original-notices.cjs')(JSON.parse(JSON.stringify(a))),yilan=require('../reports/research-handoffs/20261228-yilan2012-announced-station-electorate-and-winner-links.json');
 // Independently validated later notice additions: remove only the three known fields from precisely two scopes.
 assert.deepEqual(yilan.contexts.map(z=>z.id),['by:township:2012-09-08:宜兰县:礁溪鄉','by:township:2012-11-10:宜兰县:三星鄉']);
 for(const z of yilan.contexts){const y=old.contests.find(x=>x.id===z.id),n=y.town_scope_notice;assert.equal(y.town_scope_source,n.source);assert.equal(core.winnerAnnouncementLink(y).source,n.winnerNotice.source);assert.equal(n.electorateNotice.announcedStationElectorateRows.reduce((t,r)=>t+r.registered,0),y.turnout.electorate);assert.deepEqual([n.actualElectionDayMappingVerified,n.geometryCertified,n.originalReturnsObtained],[false,false,false]);delete y.town_scope_source;delete y.winner_source;delete y.town_scope_notice;}
 const preYilan=Buffer.from(JSON.stringify(old,null,2)+'\n');assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+preYilan.length+'\0')).update(preYilan).digest('hex'),yilan.oldManifestBlob);
 const prior=old.contests.find(x=>x.id===id);delete prior.town_scope_source;delete prior.town_scope_notice;
 const bytes=Buffer.from(JSON.stringify(old,null,2)+'\n'),oldBlob=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 assert.equal(oldBlob,proof.onlineBaseline.exactPublicFiles['assets/history-by-elections.json']);
});
test('选前公告源数据保持可复核，现有公开 UI 读取同一乡镇原件链接，缓存版本一致',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),ui=read('history-by-election-ui.js'),loader=read('history-loader.js');
 assert.ok(ui.includes("if(c.town_scope_source)source.append(' · ',official('单一乡镇范围依据',c.town_scope_source));"));
 assert.match(loader,/assets\/history-by-elections\.json\?v=[^']*nanzhuang2020-station-notice-v1/);
 const get=p=>read(p).match(/data-history-loader-version-chain="([^"]+)"/)[1];
 assert.ok(get('index.html').includes('nanzhuang2020-station-notice-v1'));assert.equal(get('index.html'),get('map-v60.html'));
});
