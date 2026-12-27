'use strict';
(async()=>{
 const $=id=>document.getElementById(id);
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node};
 const repo='https://github.com/AlexWei2048/taiwan-map-painter/';
 const types={compared:'原表有对照',linked:'线上引用',archive:'仅作资料',held:'采用待核'};
 const offices={township:'乡镇市区长',mayor:'县市长',council:'县市议员'};
 const link=(path,name)=>{const a=el('a',name);a.href=repo+path;a.target='_blank';a.rel='noopener noreferrer';return a};
 const fmt=n=>n.toLocaleString('zh-CN');
 function table(parent,title,headers,rows){
  if(!rows.length)return;
  const box=el('details'),scroll=el('div'),t=el('table');
  box.append(el('summary',title+' · '+fmt(rows.length)+' 行'));
  scroll.className='scroll';scroll.tabIndex=0;scroll.append(t);box.append(scroll);parent.append(box);
  box.ontoggle=()=>{
   if(!box.open||t.children.length)return;
   const head=t.createTHead().insertRow();
   for(const h of headers)head.append(el('th',h));
   const body=t.createTBody();
   for(const row of rows){const tr=body.insertRow();for(const cell of row)tr.append(el('td',typeof cell==='number'?fmt(cell):cell))}
  };
 }
 try{
  const res=await fetch('./assets/research-checks.json?v=6',{cache:'no-cache'});
  if(!res.ok)throw Error('read');
  const {base,items,tables,batches}=await res.json();
  const entries=Object.entries(items),sets=Object.values(tables);
  if(!entries.length||!sets.length||!/^[a-f0-9]{40}$/.test(base))throw Error('schema');
  const counts={得票:sets.reduce((s,v)=>s+v.votes.length,0),投票统计:sets.reduce((s,v)=>s+4*(v.stats?.length||0),0),性别:0,席次:0,选举人数:0,对应关系:0,当选记录:0};
  for(const g of Object.values(batches).flat())for(const [,values,stats]of g.rows){
   counts[g.field]=(counts[g.field]||0)+values.length;counts.投票统计+=stats.length;
  }
  $('intro').textContent=entries.length+' 个 PR 中，'+(sets.length+Object.keys(batches).length)+' 个可查看逐项对照，另有 '+entries.filter(([,x])=>x.kind==='held').length+' 个待核。相符字段包括'+Object.entries(counts).map(([k,v])=>k+' '+fmt(v)+' 项').join('、')+'。核对版本 '+base.slice(0,8)+'。';
  const size=8,params=new URLSearchParams(location.search);
  let group=params.has('pr')?'all':'compared',page=0;
  $('query').value=params.get('pr')?'#'+params.get('pr'):'';
  const fold=v=>v.normalize('NFKC').toLowerCase().replace(/臺/g,'台').replace(/縣/g,'县').replace(/鄉/g,'乡').replace(/鎮/g,'镇').replace(/東/g,'东').replace(/蘭/g,'兰').replace(/義/g,'义');
  const search=new Map(entries.map(([n,v])=>[n,fold(v.title+' '+(v.use||'')+' '+v.note+' '+(v.references||[]).flatMap(t=>t.rows.flat()).join(' ')+' '+(batches[n]||[]).map(g=>g.title+' '+g.labels.join(' ')+' '+g.rows.flat(2).join(' ')).join(' ')+' '+(tables[n]?.votes||[]).map(r=>r.slice(0,-2).join(' ')).join(' '))]));
  function render(){
   const term=fold($('query').value.trim());
   const rows=entries.filter(([n,v])=>(group==='all'||v.kind===group)&&(!term||term==='#'+n||term===n||(!term.startsWith('#')&&search.get(n).includes(term))));
   const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.max(0,Math.min(page,pages-1));
   $('groups').replaceChildren();
   for(const [k,text]of Object.entries({all:'全部',...types})){
    const b=el('button',text+' '+entries.filter(([,v])=>k==='all'||v.kind===k).length);
    b.setAttribute('aria-pressed',String(group===k));b.onclick=()=>{group=k;page=0;render()};$('groups').append(b);
   }
   $('total').textContent=rows.length+' 个 PR';$('list').replaceChildren();
   if(!rows.length)$('list').append(el('p','没有匹配记录。可选择“全部”或更换关键词。'));
   for(const [n,v] of rows.slice(page*size,(page+1)*size)){
    const a=el('article'),s=tables[n],links=el('div');links.className='links';
    a.append(el('small',types[v.kind]+' · #'+n),el('h2',v.title),el('p',v.note),links);
    const add=(p,t)=>{if(p)links.append(link('blob/'+base+'/'+p,t))};
    links.append(link('pull/'+n,'研究 PR'),link('commit/'+v.h,'原提交'));
    add(v.file,'交接资料');add(v.source,'研究原表');add(v.proof,'范围回执');
    if(v.receipt) add('reports/pr-backlog/review-cache-v1.json','结案记录');
    if(!s)add(v.evidence,'线上引用依据');
    add(v.loader,'读取代码');
    if(s){
     for(const p of s.files)add(p,p.includes('reconciliation')?'代码对照表':'正式票表 '+p.match(/\d{4}/)?.[0]);
     if(s.statsFile!==s.source)add(s.statsFile,'统计原表');
     const filtered=term&&term!==n?s.votes.filter(x=>fold(x.slice(0,-2).join(" ")).includes(term)):[];const ballots=filtered.length?filtered:s.votes;
     table(a,'逐笔得票',['选举','县市','选区或范围','乡镇市区','号次','正式姓名','原表','正式表'],ballots.map(r=>{
      const [year,office]=r[0].split('-');return [year+' '+offices[office],r[1],r[2],r.length===8?r[4]:'—',r[3],...r.slice(-3)]
     }));
     if(s.stats)table(a,'投票统计 · 两表一致',['范围','选举人数','投票人数','有效票','无效票'],s.stats);
    }
    const used=new Set();
    for(const g of batches[n]||[]){
     if(!used.has(g.source)){used.add(g.source);add(g.source,'研究原表 · '+g.source.split('/').pop())}
     g.files.forEach(file=>{if(!used.has(file)){used.add(file);add(file,'核对依据 · '+file.split('/').slice(-2).join('/'))}});
     const hits=term&&term!==n?g.rows.filter(r=>fold(r.flat().join(" ")).includes(term)):[];
     table(a,g.title+' · 相符字段',['地区或候选人',...g.labels,...(g.rows[0][2].length?['选举人数','投票人数','有效票','无效票']:[])],
      (hits.length?hits:g.rows).map(([k,values,stats])=>[k,...values,...stats]));
    }
    if(v.document&&/^https:\/\/(bulletin|web)\.cec\.gov\.tw\//.test(v.document)){
     const aPDF=el('a','查看公报原件');aPDF.href=v.document;aPDF.target='_blank';aPDF.rel='noopener noreferrer';links.append(aPDF);
    }
    for(const t of v.references||[])table(a,'补充资料 · '+t.title,t.headers,t.rows);
    if(v.use)a.append(el('p',v.use+'。未决字段仍待核。'));
    for(const [label,url]of v.sources||[]){
     if(!/^https:\/\/(?:[a-z0-9-]+\.)*gov\.tw\//i.test(url)&&url!=='https://news.tvbs.com.tw/life/402843')continue;
     const source=el('a',label);source.href=url;source.target='_blank';source.rel='noopener noreferrer';links.append(source);
    }
    if(v.inputs?.length){
     const box=el('details');box.append(el('summary','可复查的研究文件 · '+v.inputs.length+' 份'));
     const refs=el('div');refs.className='links';box.append(refs);
     for(const file of v.inputs)refs.append(link('blob/'+base+'/'+file,file.split('/').pop()));
     a.append(box);
    }
    $('list').append(a);
   }
   $('pager').hidden=pages<=1;$('page').textContent=(page+1)+' / '+pages;$('prev').disabled=!page;$('next').disabled=page+1>=pages;
  }
  $('query').oninput=()=>{group='all';page=0;render()};
  for(const [id,step]of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=step;render();$('groups').scrollIntoView()};
  render();
 }catch{
  $('intro').textContent='核对记录读取失败，请重新加载。';$('list').replaceChildren();
 }
})();
