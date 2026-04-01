# 🎾 wechat-tennis-booking

> 微信网球场地自动预约助手 — 当球场开放时，AI 自动帮你"抢"场地

## 背景

网球爱好者最大的痛点：热门时段的场地在开放瞬间就被抢光，人工操作根本来不及。本项目通过自动化技术，在场地开放时立即抢订，再也不错过黄金时段。

## 目标场馆

**深圳体育中心网球馆**（sztyzx.ydmap.cn）

- 预约平台：微信小程序 / 微信公众号内嵌 H5
- 开放时间：每天 07:00 开放第二天场地
- 场地类型：室内外网球场

## 功能路线图

### Phase 1 — 场地查询 ✅ 规划中
- [ ] 查询任意日期的场地状态（可用 / 已满 / 价格）
- [ ] 微信通知（Server酱）接入
- [ ] 蹲守模式：发现空场立即通知

### Phase 2 — 自动预约 🔜 下一步
- [ ] 微信登录态获取（浏览器 Cookie 导入）
- [ ] 选场 → 确认 → 下单全流程自动化
- [ ] 支付超时提醒

### Phase 3 — 生产完善
- [ ] 多账号支持
- [ ] Google Calendar 同步
- [ ] Cron 定时任务（7:00 自动触发）

## 技术栈

| 组件 | 技术 |
|------|------|
| 语言 | TypeScript |
| 浏览器自动化 | Stagehand（AI Native） |
| 参考项目 | [bayclub-gateway-booking](https://github.com/steipete/bayclub-gateway-booking) |
| 通知 | Server酱 / 飞书 Webhook |
| CLI | ts-node / tsx |

## 项目结构

```
wechat-tennis-booking/
├── SPEC.md                    # 完整规格说明书
├── README.md                  # 本文件
├── src/
│   ├── cli.ts                # wtb 命令行入口
│   ├── bots/                 # 各平台 Bot
│   ├── core/                 # 核心引擎
│   ├── notifications/         # 通知服务
│   └── config/               # 配置管理
├── config/
│   └── config.example.yaml   # 配置模板
└── skills/                   # 参考 Skill
```

## 快速开始

### 前提

- Node.js 18+
- TypeScript

### 安装

```bash
git clone https://github.com/xiaopengs/wechat-tennis-booking.git
cd wechat-tennis-booking
npm install
```

### 配置

```bash
cp config/config.example.yaml config/config.yaml
# 编辑 config.yaml，填入目标场馆信息
```

### 查询场地（无需登录）

```bash
# 查看明天场地
npx tsx src/cli.ts courts --date tomorrow

# 蹲守模式（发现空场通知）
npx tsx src/cli.ts watch --date tomorrow --slot "09:00-10:00"
```

## 当前状态

**⚠️ 项目规划阶段 — API 尚未接入验证**

已完成的：
- ✅ SPEC.md 规格文档
- ✅ 项目骨架设计
- ✅ 参考 Skill 安装（bayclub-gateway-booking）

待验证：
- 🔍 场地查询 API（需要抓包分析）
- 🔍 预约提交 API（需要微信登录态）
- 🔍 候补机制（暂不考虑）

**需要帮助：** 如果你知道这个场馆预约系统的 API 结构，或者愿意帮忙抓包分析，欢迎提交 Issue！

## 核心问题澄清

| 问题 | 状态 |
|------|------|
| 查询接口：不需要登录，可直接访问 | ✅ 已确认 |
| 预约接口：需要微信登录态 | ⚠️ 待解决 |
| 预约开放时间：每天 07:00 开放第二天 | ✅ 已确认 |
| 候补机制 | ❌ 不考虑 |
| 支付流程 | ❌ 不介入，人工处理 |

## 参考资料

- [bayclub-gateway-booking](https://github.com/steipete/bayclub-gateway-booking) — 网球场地预约自动化（英文），本项目直接参考
- [Stagehand](https://github.com/browserbase/stagehand) — AI 浏览器自动化框架
- [sztyzx.ydmap.cn](https://sztyzx.ydmap.cn) — 深圳体育中心网球馆预约平台

## License

MIT
