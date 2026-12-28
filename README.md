# 日英双赛道综合学习软件（PC 网页版 + Android APK）

移动端竖屏优先、PC 端自动适配宽屏网页版的三赛道离线学习工具，基于 **React + Vite + Tailwind CSS + Capacitor** 构建，所有学习进度 100% 本地离线存储（`LocalStorage`）。

## 1. 三大平级主模块与四阶段体系

- **三个平级主模块**（手机端底部 Tab 一键切换，PC 端顶部平级导航一键切换，无二级菜单）：
  1. **高中日语教资**：笔试科一/科二核心必背考点 + 人教版高中日语/高考日语语法（带可开关假名标注）+ 中文结构化问答 + 10 分钟全日语试讲抽题卡（支持 5/10 分钟切换）+ 日语答辩。
  2. **英语外贸**：Incoterms 2020、T/T 与 L/C、RFQ/MOQ、外贸全流程 SOP、谈判催单与 PI 模板、英文报价邮件积木拼装、风控实战。
  3. **英语货代**：FCL/LCL、MBL/HBL、电放、Demurrage/Detention、海运出口 OP SOP、催单核单与异常沟通话术、OP 邮件积木拼装、止损与理赔实战。
- **主线 3 阶段 + 独立 EX 精进区**（全部默认开放，不做闯关解锁）：
  - **Stage 1 · 基础 (`basic`)**：核心考点/术语闪卡。
  - **Stage 2 · 高频 (`high_freq`)**：标准 SOP 骨架、全日语课堂指令、中文结构化框架与商务高频模板。
  - **Stage 3 · 实用 (`practical`)**：10 分钟模拟试讲抽题卡（5/10 分钟切换）、教案/邮件积木拼装器、常规答辩/业务情景演练。
  - **主线 100% 通关**：完成 Stage 1~3 自动判定该模块主线 100% 通关，点亮通关徽章并奖励额外 `+150 XP`。
  - **Stage 4 · EX 精进区 (`mastery`)**：独立计分与精进徽章（不计入主线 100% 进度），全通关额外奖励 `+100 XP`。

---

## 2. PC 网页版运行 & GitHub 云端自动打 APK

- **PC 网页版**：直接双击根目录 `启动PC网页版.bat`，或命令行运行 `npm.cmd run dev`。
- **Android APK**：推送到 GitHub 仓库 `main` 分支后，在 **Actions → Build Android APK → Artifacts** 下载 `dual-track-learning-apk` 解压安装即可。

---

## 3. 题库解耦目录与防灌水字段规范

所有题库按赛道与阶段解耦在根目录 `data/` 下，每条数据均强制包含 `stage`（`1 | 2 | 3 | 4`）、`depth`（`"basic" | "high_freq" | "practical" | "mastery"`）和 `pitfall`（真实考场失分雷区或行业避雷点）：

```text
data/
├── jp-teaching/   # 高中日语教资（stage1.json ~ stage4.json）
├── en-trade/      # 英语外贸（stage1.json ~ stage4.json）
└── en-freight/    # 英语货代（stage1.json ~ stage4.json）
```
