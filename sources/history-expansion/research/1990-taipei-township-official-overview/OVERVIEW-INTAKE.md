# 原臺北縣 1990 鄉鎮市長投票概況候選

固定 main `147b9a75922138f9891cc6a733819fcd0ddc7886`，本研究只改原 #160 研究目录。保留当届原县、乡镇市、票种和日期，直接使用选委会原表 PDF 1–2、印刷383–384页。原件完整归档在 raw/；29乡镇市四项共116，县实投/有效/无效当前 null 证实 3，共119个核心候选。已知县合计选民、公布率与78名既有候选票不重录。可选已领未投29格（17个原印零）单列，县41只作控制。中和原印58.26%和整数复算58.30%并存；票数无冲突。

## 验收

先执行 `python scripts/collaboration_v2.py validate <本目录>`。将固定 main 与实际 Pages 对应的 township-taipei-1990-official.json 放在独立目录，运行 `python <本目录>/replay-overview-intake.py <main原档> <实取Pages原档> <本目录>/raw/official-overview.pdf`，stdout 应与 candidate-overview-intake.json 逐字相同。旧值守卫区分乡镇 statistics 缺键、县三项 null 与已知选民数。两表页手抄来源及县/乡逐级对账均在包内。通用 plan 不写入新增结构；manifest 的标准 scalar candidates 为空，specializedCandidate 指向只读专用候选。现有加载器刻意拒绝新增结构，须主 Chat 接线并复验后再采用；不改席次、性别、候选票、边界、正式数据或网站。