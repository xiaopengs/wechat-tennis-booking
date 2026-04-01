import { WechatBot } from '../bots/WechatBot.js';
import { logger } from '../utils/logger.js';
import { notifySuccess, notifyAvailable, notifyError } from '../notifications/ServerChan.js';
import type { AppConfig, Court, TimeSlot } from '../types/index.js';

export interface BookingEngineOptions {
  config: AppConfig;
  accountName: string;
  debuggerUrl?: string;
}

export class BookingEngine {
  private bot: WechatBot;
  private config: AppConfig;
  private accountName: string;

  constructor(options: BookingEngineOptions) {
    this.config = options.config;
    this.accountName = options.accountName;
    this.bot = new WechatBot({
      debuggerUrl: options.debuggerUrl,
      venueId: this.getAccount().venueId,
      salesItemId: this.getAccount().salesItemId,
    });
  }

  getAccount() {
    const acc = this.config.accounts.find(a => a.name === this.accountName);
    if (!acc) throw new Error(`Account not found: ${this.accountName}`);
    return acc;
  }

  getNotificationConfig() {
    return this.config.notifications;
  }

  getTargets() {
    return this.config.targets.filter(t => t.accountRef === this.accountName);
  }

  // ─────────────────────────────────────────────────
  // Phase 1: Query
  // ─────────────────────────────────────────────────

  async init(): Promise<void> {
    await this.bot.init();
  }

  async close(): Promise<void> {
    await this.bot.close();
  }

  /**
   * Query available courts for a specific date
   */
  async queryDate(dateStr: string): Promise<Court[]> {
    logger.info(`Querying available courts for ${dateStr}...`);
    await this.bot.navigateToVenue();
    const courts = await this.bot.getAvailableCourts(dateStr);
    return courts;
  }

  /**
   * Pretty print court availability
   */
  printCourts(courts: Court[]): void {
    if (courts.length === 0) {
      logger.warn('No court data available');
      return;
    }

    console.log('\n┌─────────────────────────────────────────────┐');
    console.log('│           场地查询结果                         │');
    console.log('└─────────────────────────────────────────────┘');

    for (const court of courts) {
      const availableSlots = court.slots.filter(s => s.available);
      const status = availableSlots.length > 0 ? `✅ ${availableSlots.length} 个时段可预约` : '❌ 已满';

      console.log(`\n${court.name} ${court.type ? `(${court.type})` : ''} ${status}`);

      for (const slot of court.slots) {
        const icon = slot.available ? '✅' : '❌';
        const price = slot.price ? ` ¥${slot.price}` : '';
        console.log(`  ${icon} ${slot.time}${price}`);
      }
    }
    console.log('');
  }

  // ─────────────────────────────────────────────────
  // Phase 2: Watch Mode (polling + notification)
  // ─────────────────────────────────────────────────

  /**
   * Watch mode: poll for availability and notify when found
   */
  async watch(options: {
    date: string;
    timeSlots?: string[];
    courts?: string[];
    maxPrice?: number;
    durationSeconds?: number;
  }): Promise<void> {
    const {
      date,
      timeSlots,
      courts,
      maxPrice,
      durationSeconds = 3600,
    } = options;

    const startTime = Date.now();
    const interval = this.config.polling.intervalSeconds * 1000;
    const notif = this.getNotificationConfig();

    logger.info(`Starting watch mode for ${date} (duration: ${durationSeconds}s, interval: ${interval/1000}s)`);
    logger.info(`Target: ${timeSlots?.join(', ') || 'any time'}, courts: ${courts?.join(', ') || 'any'}`);

    while (Date.now() - startTime < durationSeconds * 1000) {
      try {
        const allCourts = await this.queryDate(date);

        // Find matching available slots
        for (const court of allCourts) {
          const matchesCourt = !courts || courts.length === 0 ||
            courts.some(c => court.name.includes(c));

          for (const slot of court.slots) {
            const matchesSlot = !timeSlots || timeSlots.length === 0 ||
              timeSlots.some(ts => slot.time.startsWith(ts.substring(0, 5)));

            const matchesPrice = !maxPrice || !slot.price || slot.price <= maxPrice;

            if (matchesCourt && matchesSlot && slot.available && matchesPrice) {
              logger.success(`Found available: ${court.name} ${slot.time}!`);

              await notifyAvailable(notif.webhook, date, [`${court.name} ${slot.time}`], notif.type as 'wechat' | 'feishu');

              // Try to book
              const booked = await this.bot.bookSlot(court.id, slot.time.split('-')[0], slot.time.split('-')[1]);
              if (booked) {
                await notifySuccess(notif.webhook, court.name, slot.time, notif.type as 'wechat' | 'feishu');
                return; // Done
              }
            }
          }
        }

        logger.info(`No matching slots found, continuing to watch...`);
      } catch (err) {
        logger.error(`Error during watch: ${err}`);
      }

      await this.sleep(interval);
    }

    logger.info('Watch duration ended.');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ─────────────────────────────────────────────────
  // Phase 3: Auto-book (if login is available)
  // ─────────────────────────────────────────────────

  async tryBook(date: string, targetTime: string, courtName?: string): Promise<boolean> {
    const courts = await this.queryDate(date);

    for (const court of courts) {
      const matchesCourt = !courtName || court.name.includes(courtName);

      for (const slot of court.slots) {
        if (slot.available && slot.time.startsWith(targetTime.substring(0, 5)) && matchesCourt) {
          logger.info(`Attempting to book: ${court.name} ${slot.time}`);

          const booked = await this.bot.bookSlot(
            court.id,
            slot.time.split('-')[0],
            slot.time.split('-')[1]
          );

          if (booked) {
            const notif = this.getNotificationConfig();
            await notifySuccess(notif.webhook, court.name, slot.time, notif.type as 'wechat' | 'feishu');
            return true;
          }
        }
      }
    }

    return false;
  }
}
