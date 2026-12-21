import re,pathlib
old=pathlib.Path('cec2020.txt').read_text()
section=old[old.index('桃園市                             計6人'):].split('臺中市',1)[0]
blocks={int(k):v for k,v in (re.findall(r'第\s*([1-6])\s*選舉區：\s*1\s+(.*?)(?=\s*第\s*[1-6]\s*選舉區：|$)',section,re.S))}
assert set(blocks)==set(range(1,7))
# Independent transcription of the published 2024 CEC scan, pp.7–8.
villages={
1:'汴洲 春日 會稽 檜樂 大有 寶山 寶民 大興 大業 忠義 福元 三元 青溪 三民 萬壽',
3:'石頭 青埔 華愛 龍昌 三民 光明 信義 新明 龍東 山東 仁義 成功 後寮 新街 龍德 仁福 自立 洽溪 青溪 新興 龍興 中央 自治 振興 過嶺 舊明 內定 健行 福德 中建 內厝 至善 莊敬 德義 中原 內壢 和平 復華 文化 幸福 復興 興華 中榮 月眉 忠孝 普仁 興和 中壢 水尾 忠義 普忠 興南 五福 正義 忠福 興福 普強 興國 五權 永光 明德 普義 龍平 永福 東興 普慶 仁美 永興 芝芭 龍岡 中興 興平 龍慈 自信 林森 金華',
4:'中路 同安 福安 中寧 成功 信光 福林 中德 自強 南門 龍山 大林 大樹 中興 西門 南埔 龍安 文中 西埔 南華 龍岡 大豐 文化 西湖 建國 龍祥 中山 文昌 龍鳳 中平 文明 泰山 豐林 中正 北門 東山 莊敬 中成 北埔 東門 朝陽 寶慶 中和 民生 東埔 雲林 中信 永安 武陵 慈文 中原 永興 長安 新埔 經國 中埔 玉山 長美 中泰 光興 長德 同德 明德 瑞慶 寶安 中聖 龍壽',
6:'興仁 自強 中正 中山 篤行 仁愛 仁和 仁祥 華勛 仁德 中堅 龍安'}
allareas={1:['蘆竹','龜山'],2:['大園','觀音','新屋','楊梅'],3:[],4:[],5:['平鎮','龍潭'],6:['八德','大溪','復興']}
parents={1:'桃園',3:'中壢',4:'桃園',6:'中壢'}
expect={1:['檜樂','寶民'],3:['青溪','興華','興福'],4:['經國']}
for n,b in blocks.items():
 s=re.sub(r'\s+','',b)
 prefix, sep, tail=s.partition('－')
 whole=re.findall(r'([\u3400-\u9fff]{2,4})區[、。]',prefix)
 assert whole==allareas[n],(n,whole)
 current=villages.get(n,'').split()
 if sep: 
  assert prefix.endswith(parents[n]+'區')
  oldnames=tail.split('等')[0].strip('。').split('、')
  names=[x+'里' for x in current]
  assert len(set(names))==len(names) and len(set(oldnames))==len(oldnames)
  add=[k for k in names if k not in oldnames]
  assert add==[k+'里' for k in expect.get(n,[])] and not set(oldnames)-set(names)
  print(n,parents[n],len(oldnames),len(names),add)
 else: assert not current
print('all 6 Taoyuan districts: full-town memberships and 6 seat counts unchanged; six additions across districts 1,3,4 only')
