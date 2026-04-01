# 🎾 wechat-tennis-booking

> 微信网球场地自动预约助手 — 当球场开放时，AI 自动帮你"抢"场地

## 目标场馆

**深圳体育中心网球馆**（sztyzx.ydmap.cn）

- 预约平台：微信内嵌 H5（ydmap 运动场馆预约平台）
- 开放时间：每天 07:00 开放第二天场地
- 查询接口：**无需登录**即可查询
- 预约接口：**需要微信登录态**

## 功能路线图

### Phase 1 — 场地查询 ✅ 已完成
- [x] `wtb courts --date YYYY-MM-DD` 查看某天场地列表
- [x] `wtb watch --date tomorrow` 蹲守模式，发现空场立即通知
- [x] 微信通知（Server酱 / 飞书 Webhook）接入

### Phase 2 — 自动预约 🔜 开发中
- [ ] 微信登录态获取（通过用户本地 Chrome CDP）
- [ ] 选场 → 确认 → 下单全流程自动化
- [ ] 支付超时提醒

### Phase 3 — 生产完善
- [ ] 多账号支持
- [ ] Google Calendar 同步
- [ ] Cron 定时任务（7:00 自动触发）

## 技术栈

| 组件 | 技术 |
|------|------|
| 语言 | TypeScript (ESNext) |
| 浏览器自动化 | Playwright (CDP) |
| 参考项目 | [bayclub-gateway-booking](https://github.com/steipete/bayclub-gateway-booking) |
| 通知 | Server酱 / 飞书 Webhook |
| CLI | tsx / ts-node |
| 配置 | YAML |

## 快速开始

### 前提

- Node.js 18+
- Google Chrome（本地已安装）

### 1. 安装依赖

```bash
cd wechat-tennis-booking
npm install
```

### 2. 配置

```bash
cp config/config.example.yaml config/config.yaml
# 编辑 config.yaml，填入通知 webhook
```

### 3. 启动本地 Chrome 远程调试模式

**macOS:**
```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug
```

**Linux (Ubuntu/Debian):**
```bash
google-chrome \
  --headless=new \
  --remote-debugging-port=9222 \
  --user-data-dir=/tmp/chrome-debug
```

**Windows:**
```powershell
"C:\Program Files\Google\Chrome\Application\chrome.exe" ^
  --headless=new ^
  --remote-debugging-port=9222 ^
  --user-data-dir=%TEMP%\chrome-debug
```

### 4. 运行

```bash
# 查看明天场地
npm run dev -- courts --date tomorrow

# 蹲守模式（持续监控，发现空场通知并尝试预约）
npm run dev -- watch --date tomorrow --duration 3600

# 尝试预约
npm run dev -- book --date tomorrow --slot 09:00

# 指定本地 Chrome CDP 地址（默认 localhost:9222）
npm run dev -- courts --date tomorrow --debugger http://localhost:9222
```

## 项目结构

```
wechat-tennis-booking/
├── src/
│   ├── cli.ts                 # wtb 命令行入口
│   ├── bots/
│   │   └── WechatBot.ts      # 浏览器自动化核心（Playwright CDP）
│   ├── core/
│   │   └── BookingEngine.ts  # 预约引擎
│   ├── notifications/
│   │   └── ServerChan.ts     # Server酱 / 飞书通知
│   ├── config/
│   │   └── loader.ts         # YAML 配置加载
│   ├── types/
│   │   └── index.ts          # TypeScript 类型定义
│   └── utils/
│       └── logger.ts         # 彩色日志工具
├── config/
│   ├── config.example.yaml   # 配置模板
│   └── config.yaml           # 实际配置（不提交 git）
├── package.json
├── tsconfig.json
├── SPEC.md                   # 完整规格说明
└── README.md
```

## 配置说明

```yaml
accounts:
  - name: "深圳体育中心"
    venueId: "102549"
    salesItemId: "100704"

notifications:
  type: "serverchan"          # serverchan 或 feishu
  webhook: "https://sctapi.ftqq.com/SENDKEYxxx"

polling:
  intervalSeconds: 3           # 查询间隔，不要太短
```

## 核心问题澄清

| 问题 | 状态 |
|------|------|
| 查询接口：不需要登录，可直接访问 | ✅ 已确认 |
| 预约接口：需要微信登录态 | ⚠️ 需要通过 CDP 获取 |
| 预约开放时间：每天 07:00 开放第二天 | ✅ 已确认 |
| 候补机制 | ❌ 不考虑 |

## 已知 API 端点

| 端点 | 用途 |
|------|------|
| `getVenueOrderList` | 场地订单列表（含可用时段） |
| `getVenueCalendarList` | 日历（哪天开放预约） |
| `getSportVenueConfig` | 场地配置信息 |

所有请求包含签名参数 `type__1556`，需通过浏览器 JS 生成。

## License

MIT
