# #798 独立原件重放（未合并、非结案回执）
固定研究头 8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492。按 CHECKSUMS 取该头来源目录所列资产，解出 CSV 和 official HTML，在含原研究压缩 JSON 的同一目录运行：
- python independent.py <固定 main 的 assets/history-2026.json>
- python official_replay.py . <固定 main 的 assets/history-2026.json>
两票种分别 37 乡镇、1,563 所四项统计与原页一致。票数以两份原 CSV 的原印单位核对，2,332格；其中国内县市/选区既有票不重计。全四项可复核为平地 468 组（单列421 / 合报47）及山地 468 组（单列424 / 合报44）。应保留原组：未证实的村里四项统计不能填零，麻豆山地0423仅上级对账；几何不视为当届法定线。本候选只补独立验收证据，尚未写入网站。
