#!/usr/bin/env node
/**
 * wtb - WeChat Tennis Booking CLI
 *
 * Usage:
 *   wtb courts --date 2026-04-03
 *   wtb watch --date tomorrow --slot 09:00-10:00 --duration 3600
 *   wtb book --date tomorrow --slot 09:00 --court 1号场
 *   wtb status
 */

import { loadConfig } from './config/loader.js';
import { BookingEngine } from './core/BookingEngine.js';
import { logger } from './utils/logger.js';

type Command = 'courts' | 'watch' | 'book' | 'status' | 'help';

function parseArgs(argv: string[]): {
  command: Command;
  date?: string;
  slot?: string;
  court?: string;
  account?: string;
  duration?: number;
  debug?: string;
  config?: string;
} {
  const args = argv.slice(2);
  const result: ReturnType<typeof parseArgs> = { command: 'help' };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case 'courts':
      case 'watch':
      case 'book':
      case 'status':
        result.command = arg;
        break;
      case '--date':
      case '-d':
        result.date = args[++i];
        break;
      case '--slot':
      case '-s':
        result.slot = args[++i];
        break;
      case '--court':
      case '-c':
        result.court = args[++i];
        break;
      case '--account':
      case '-a':
        result.account = args[++i];
        break;
      case '--duration':
        result.duration = parseInt(args[++i], 10);
        break;
      case '--debug':
      case '--debugger':
        result.debug = args[++i];
        break;
      case '--config':
        result.config = args[++i];
        break;
      case '--help':
      case '-h':
        result.command = 'help';
        break;
    }
  }

  return result;
}

function normalizeDate(dateStr: string): string {
  const today = new Date();

  switch (dateStr.toLowerCase()) {
    case 'today': {
      return today.toISOString().split('T')[0];
    }
    case 'tomorrow': {
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      return tomorrow.toISOString().split('T')[0];
    }
    default: {
      // Assume YYYY-MM-DD format
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
      }
      throw new Error(`Cannot parse date: ${dateStr}`);
    }
  }
}

function printHelp(): void {
  console.log(`
🎾 wtb - 微信网球场地自动预约助手

用法:
  wtb <command> [options]

命令:
  courts    查询场地状态
  watch     蹲守模式，发现空场通知并自动预约
  book      手动尝试预约
  status    查看账号登录状态
  help      显示帮助

选项:
  --date, -d <date>       目标日期 (YYYY-MM-DD, today, tomorrow)
  --slot, -s <time>      目标时段 (如 09:00-10:00)
  --court, -c <name>     偏好场地 (如 1号场)
  --account, -a <name>    使用的账号名称 (默认: 第一个账号)
  --duration <seconds>    蹲守持续时间 (默认: 3600)
  --debugger <url>        Chrome 远程调试地址 (默认: localhost:9222)
  --config <path>         配置文件路径

示例:
  wtb courts --date tomorrow
  wtb watch --date tomorrow --slot 09:00-10:00 --duration 3600
  wtb book --date tomorrow --slot 09:00 --court 1号场

环境变量:
  WTB_DEBUGGER_URL    Chrome 远程调试地址
  WTB_CONFIG          配置文件路径
`);
}

async function main() {
  const args = parseArgs(process.argv);

  if (args.command === 'help') {
    printHelp();
    return;
  }

  try {
    const config = loadConfig(args.config);
    const accountName = args.account || config.accounts[0].name;

    const engine = new BookingEngine({
      config,
      accountName,
      debuggerUrl: args.debug || process.env.WTB_DEBUGGER_URL,
    });

    await engine.init();

    switch (args.command) {
      case 'courts': {
        const date = normalizeDate(args.date || 'tomorrow');
        const courts = await engine.queryDate(date);
        engine.printCourts(courts);
        break;
      }

      case 'watch': {
        if (!args.date) {
          logger.error('--date is required for watch mode');
          process.exit(1);
        }
        const date = normalizeDate(args.date);
        const timeSlots = args.slot ? [args.slot] : [];
        const courts = args.court ? [args.court] : undefined;

        await engine.watch({
          date,
          timeSlots,
          courts,
          durationSeconds: args.duration,
        });
        break;
      }

      case 'book': {
        if (!args.date || !args.slot) {
          logger.error('--date and --slot are required for booking');
          process.exit(1);
        }
        const date = normalizeDate(args.date);
        const booked = await engine.tryBook(date, args.slot, args.court);
        if (booked) {
          logger.success('Booking successful!');
        } else {
          logger.error('Booking failed or no available slot found.');
          process.exit(1);
        }
        break;
      }

      case 'status': {
        const courts = await engine.queryDate(
          normalizeDate(args.date || 'today')
        );
        engine.printCourts(courts);
        break;
      }
    }

    await engine.close();
  } catch (err) {
    logger.error(`Fatal error: ${err}`);
    process.exit(1);
  }
}

main();
