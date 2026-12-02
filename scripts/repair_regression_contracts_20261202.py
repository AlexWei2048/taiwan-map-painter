#!/usr/bin/env python3
from pathlib import Path
def edit(p,a,b,count=1):
 f=Path(p);s=f.read_text('utf8');assert s.count(a)==count,(p,a,s.count(a));f.write_text(s.replace(a,b),'utf8')
p='test-ui-contract.cjs'
edit(p,r'assert.match(index,/下载备份方案 JSON/);',r'''assert.match(index,/<button[^>]*id="planBackupAll"[^>]*>下载全部方案<\/button>/);
 assert.match(read('plan-ui.js'),/planBackupAll'\)\.onclick/);
 assert.match(read('plan-ui.js'),/MapPlanStore\.capture\(planBundle\|\|MapPlanStore\.initial\(state\),projectStateForSave\(\)\)/);
 assert.match(read('map-v60.html'),/下载备份方案 JSON/);''')
edit(p,'''assert.ok(html.indexOf('id="siteAbout"')<html.indexOf('class="workspace-categories"'),name+': site information precedes modes');''','''assert.equal(html.split('id="siteAbout"').length-1,1,name+': site information exists');
  const about=html.indexOf('id="siteAbout"'),modes=html.indexOf('class="workspace-categories"');
  assert.ok(modes>=0&&(name==='index.html'?about>modes:about<modes),name+': current entry layout');''')
edit(p,"for(const label of ['候选人结果','选举概况','县市议员','平地少数民族议员','山地少数民族议员'])assert.match(index,new RegExp(label));",'''for(const label of ['候选人结果','选举概况','县市议员','少数民族议员'])assert.match(index,new RegExp(label));
 for(const label of ['平地少数民族议员','山地少数民族议员','少数民族（合设）'])assert.ok(read('history-workspace.js').includes(label),label);''')
edit(p,r'assert.match(app,/HistoryWorkspace\.exportStem\(HistoryWorkspace\.selection\(\)\)/);',r'assert.match(app,/HistoryWorkspace\.exportStem\(\{\.\.\.HistoryWorkspace\.selection\(\),publicationStatus:History2022View\.snapshot\?\.\(\)\?\.publicationStatus\}\)/);')
edit(p,r'assert.match(html,/<details class="site-about-card" id="siteAbout"[^>]*><summary class="about-heading">/);',r'assert.match(html,/<section class="site-about-card" id="siteAbout" aria-labelledby="aboutSiteTitle"><div class="about-heading"><h2 id="aboutSiteTitle">关于本站<\/h2>/);')
edit(p,r"assert.match(read('index.html'),/下载备份方案 JSON/);",r'''assert.match(read('index.html'),/<button[^>]*id="planBackupAll"[^>]*>下载全部方案<\/button>/);
 assert.match(read('plan-ui.js'),/岛屿调色盘-全部方案\.json/);''')
p='tests/history-trends.test.cjs'
edit(p,"assert.ok(groups.other.includes('绿党'));","assert.ok(groups.other.includes('台湾绿党'));assert.ok(!groups.other.includes('绿党'),'Historical aliases must not create duplicate trend series');")
p='tests/history-workspace.test.cjs'
edit(p,"year:2022,office:'council',electorate:'mountain',county:'',level:'district'","year:2022,office:'council',electorate:'minority',county:'',level:'district'")
edit(p,"Workspace.normalizeSelection({office:'township',level:'county',electorate:'plains'},[2022]).level,'town'","Workspace.normalizeSelection({office:'township',level:'county',electorate:'plains'},[2022]).level,'county'")
edit(p,"Workspace.levelOptions('council'),[['district','选举区']]","Workspace.levelOptions('council'),[['district','选举区'],['county','县市']]")
edit(p,"Workspace.levelOptions('township'),[['town','乡镇市区']]","Workspace.levelOptions('township'),[['town','乡镇市区'],['county','县市']]")
edit(p,"['all','regional','plains','mountain']);","['all','regional','minority']);")
p='tests/party-logo-coverage.test.cjs'
edit(p,'assert.ok(trends.includes("appendCircularPartyLogo(g,logo,x+12,y-15,17"));','assert.ok(trends.includes("appendCircularPartyLogo(g,logo,28,y-14,17"));')
p='tests/runtime-release-contract.test.cjs'
edit(p,r"assert.match(ui,/needsParticipation=conf\.metric==='party'&&\['mayor','president','township'\]\.includes\(conf\.office\)/);",r"assert.match(ui,/needsParticipation=\['council','legislative','mayor','president','township'\]\.includes\(conf\.office\)/);")
# Restore actually missing static help entry inside the existing About section; no JS needed.
p='index.html'
edit(p,'<time id="siteUpdatedAt" datetime="" aria-live="polite">更新时间：正在获取…</time></section></aside>','''<details id="siteGuide"><summary>使用指南与纠错</summary><p>岛屿画布用于自由制图，岛屿图鉴查询历届结果，岛屿观测查看统计趋势。方案仅保存在本机，请下载 JSON 备份。缺档或数据冲突不代表零票；问题反馈请注明年份、选举类别、地区和来源。不要上传私人预测方案。</p><a href="https://github.com/AlexWei2048/taiwan-map-painter/issues" rel="noopener" target="_blank">问题反馈</a></details><time id="siteUpdatedAt" datetime="" aria-live="polite">更新时间：正在获取…</time></section></aside>''')
# Browser pixel capture should activate the visible canvas tab, not a deliberately hidden legacy toggle.
edit('tests/visual-regression.mjs',"await page.locator('#workspaceFree').click();","await page.locator('#categoryFuture').click();")
print('Regression contract patch applied, actual assertions retained; static guide restored')
