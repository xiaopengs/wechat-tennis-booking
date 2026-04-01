// @ts-nocheck
import { chromium, type CDPSession, type Page } from 'playwright';
import { logger } from '../utils/logger.js';
import type { Court, TimeSlot, VenueOrderItem } from '../types/index.js';

export interface WechatBotOptions {
  debuggerUrl?: string;       // e.g. "http://localhost:9222"
  headless?: boolean;
  username?: string;
  password?: string;
  venueId: string;
  salesItemId: string;
}

export class WechatBot {
  private browser: Awaited<ReturnType<typeof chromium.connectOverCDP>> | null = null;
  private page: Page | null = null;
  private cdpSession: CDPSession | null = null;
  private options: WechatBotOptions;
  private isLoggedIn = false;

  constructor(options: WechatBotOptions) {
    this.options = {
      headless: true,
      ...options,
    };
  }

  // ─────────────────────────────────────────────────
  // Initialization
  // ─────────────────────────────────────────────────

  async init(): Promise<void> {
    const { debuggerUrl } = this.options;

    if (debuggerUrl) {
      // Connect to existing Chrome (user's local browser)
      logger.info(`Connecting to Chrome at ${debuggerUrl}...`);
      this.browser = await chromium.connectOverCDP(debuggerUrl);
    } else {
      // Launch a new browser
      logger.info('Launching new Chrome...');
      this.browser = await chromium.launch({
        headless: this.options.headless ?? true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-blink-features=AutomationControlled',
        ],
      });
    }

    const context = this.browser.contexts()[0] ?? await this.browser.newContext();
    this.page = context.pages()[0] ?? await context.newPage();

    logger.success('Browser initialized');
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
      this.cdpSession = null;
      this.isLoggedIn = false;
      logger.info('Browser closed');
    }
  }

  // ─────────────────────────────────────────────────
  // Navigation
  // ─────────────────────────────────────────────────

  /**
   * Navigate to the venue booking page
   */
  async navigateToVenue(): Promise<void> {
    if (!this.page) throw new Error('Bot not initialized');

    const { venueId, salesItemId } = this.options;
    const url = `https://sztyzx.ydmap.cn/booking/schedule/${venueId}?salesItemId=${salesItemId}`;

    logger.info(`Navigating to ${url}...`);
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(3000);

    logger.info(`Current URL: ${this.page.url()}`);
    logger.info(`Page title: ${await this.page.title()}`);
  }

  /**
   * Inject API interceptor to capture the actual API responses
   * This lets us get the real JSON data even when the page uses JS to load it
   */
  async injectApiInterceptor(): Promise<void> {
    if (!this.page) throw new Error('Bot not initialized');

    await this.page.evaluate(() => {
      const origFetch = window.fetch;
      const origXHR = window.XMLHttpRequest;

      // Intercept fetch
      window.fetch = async (...args) => {
        const response = await origFetch(...args);
        const url = args[0] as string;
        if (typeof url === 'string' && url.includes('/api/')) {
          try {
            const clone = response.clone();
            const json = await clone.json();
            // Dispatch custom event with API response
            window.dispatchEvent(new CustomEvent('__api_response__', {
              detail: { url, data: json }
            }));
          } catch { /* ignore non-JSON */ }
        }
        return response;
      };

      // Intercept XHR
      window.XMLHttpRequest = class extends origXHR {
        open(method: string, url: string | URL) {
          (this as any).__url = url.toString();
          return super.open(method, url);
        }
        send() {
          this.addEventListener('load', () => {
            const url = (this as any).__url;
            if (typeof url === 'string' && url.includes('/api/')) {
              try {
                const json = JSON.parse(this.responseText);
                window.dispatchEvent(new CustomEvent('__api_response__', {
                  detail: { url, data: json }
                }));
              } catch { /* ignore */ }
            }
          });
          return super.send();
        }
      };
    });

    logger.info('API interceptor injected');
  }

  // ─────────────────────────────────────────────────
  // Data Fetching
  // ─────────────────────────────────────────────────

  /**
   * Fetch venue order list using the API directly via CDP
   * This captures the actual API call from Chrome DevTools Protocol
   */
  async fetchVenueOrderList(dateStr: string): Promise<VenueOrderItem[]> {
    if (!this.page) throw new Error('Bot not initialized');

    const curDate = new Date(dateStr);
    const curDateMs = curDate.getTime();

    // Set up response listener before navigating
    const apiData: { url: string; data: unknown }[] = [];

    const handler = (event: Event) => {
      const { url, data } = (event as CustomEvent).detail;
      if (url.includes('getVenueOrderList')) {
        apiData.push({ url, data });
      }
    };

    this.page.on('console', msg => {
      // Also capture console logs from the page
      if (apiData.length > 0 && apiData[apiData.length - 1]) {
        // Store for later
      }
    });

    await this.page.evaluate(() => {
      window.addEventListener('__api_response__', ((e: CustomEvent) => {
        // @ts-ignore
        window.__capturedApiData = window.__capturedApiData || [];
        // @ts-ignore
        window.__capturedApiData.push(e.detail);
      }) as EventListener);
    });

    // Navigate to trigger API calls
    await this.navigateToVenue();
    await this.page.waitForTimeout(5000);

    // Try to read captured data
    const captured = await this.page.evaluate(() => {
      // @ts-ignore
      return window.__capturedApiData || [];
    });

    if (captured.length > 0) {
      logger.info(`Captured ${captured.length} API response(s)`);
      // Find the getVenueOrderList response
      const orderListResp = captured.find(
        (c: { url: string }) => c.url.includes('getVenueOrderList')
      );
      if (orderListResp) {
        return (orderListResp.data as { data?: { list?: VenueOrderItem[] } })?.data?.list ?? [];
      }
    }

    // Fallback: extract data from DOM
    logger.warn('Could not capture API response, falling back to DOM parsing');
    return this.parseOrderListFromDOM();
  }

  /**
   * Parse venue order list from the rendered DOM
   * Used as fallback when API interception doesn't work
   */
  async parseOrderListFromDOM(): Promise<VenueOrderItem[]> {
    if (!this.page) throw new Error('Bot not initialized');

    // Wait for content to load
    await this.page.waitForTimeout(3000);

    const courts = await this.page.evaluate(() => {
      // Try to find court elements in the Vue app
      // This is site-specific and may need adjustment
      const result: VenueOrderItem[] = [];

      // Look for common court booking patterns in the DOM
      const allElements = Array.from(document.querySelectorAll('*'));

      // Find time slots
      const timeSlotEls = allElements.filter(el => {
        const text = el.textContent?.trim() || '';
        return /^\d{2}:\d{2}$/.test(text) && el.children.length === 0;
      });

      // Look for booking status indicators (available/taken)
      const courtContainers = document.querySelectorAll('[class*="court"], [class*="slot"], [class*="venue"]');

      courtContainers.forEach((container, idx) => {
        const containerEl = container as HTMLElement;
        const name = containerEl.querySelector('[class*="name"], [class*="title"]')?.textContent?.trim() || `场地${idx + 1}`;
        const text = containerEl.innerText || '';

        // Parse time slots from this container
        const timeMatches = text.match(/\d{2}:\d{2}[^\d]*/g);
        const isAvailable = text.includes('可预约') || text.includes('available') || !text.includes('已满');

        if (timeMatches && timeMatches.length > 0) {
          result.push({
            courtId: String(idx + 1),
            courtName: name,
            canBook: isAvailable,
            startTime: timeMatches[0]?.replace(/[^\d:]/g, ''),
          });
        }
      });

      return result;
    });

    return courts;
  }

  /**
   * Get available courts for a specific date
   */
  async getAvailableCourts(dateStr: string): Promise<Court[]> {
    const rawItems = await this.fetchVenueOrderList(dateStr);

    if (rawItems.length === 0) {
      logger.warn(`No data returned for ${dateStr}`);
      return [];
    }

    // Group by court
    const courtMap = new Map<string, Court>();

    for (const item of rawItems) {
      const name = item.courtName || `场地${item.courtId}`;
      if (!courtMap.has(name)) {
        courtMap.set(name, {
          id: item.courtId || name,
          name,
          type: item.courtType || '',
          slots: [],
        });
      }
      const court = courtMap.get(name)!;
      if (item.startTime && item.endTime) {
        court.slots.push({
          time: `${item.startTime}-${item.endTime}`,
          available: (item.canBook ?? false) || item.status === 0,
          price: item.price,
          courtId: item.courtId,
          courtName: item.courtName,
        });
      }
    }

    return Array.from(courtMap.values());
  }

  // ─────────────────────────────────────────────────
  // Booking (Phase 2)
  // ─────────────────────────────────────────────────

  /**
   * Check if we can book (logged in state)
   */
  async checkLoginState(): Promise<boolean> {
    if (!this.page) return false;
    // Look for user avatar or account-related elements
    const bodyText = await this.page.evaluate(() => document.body.innerText);
    return bodyText.includes('我的') || bodyText.includes('订单') || bodyText.includes('个人中心');
  }

  /**
   * Book a specific court and time slot
   */
  async bookSlot(courtId: string, startTime: string, endTime: string): Promise<boolean> {
    if (!this.page) throw new Error('Bot not initialized');

    logger.info(`Attempting to book: ${courtId} at ${startTime}-${endTime}`);

    try {
      // Find and click the target slot
      const clicked = await this.page.evaluate((courtId: string, startTime: string) => {
        // Find court element by ID or name
        const courtEls = Array.from(document.querySelectorAll('[class*="court"], [class*="slot"]'));

        for (const el of courtEls) {
          const text = el.innerText || '';
          if (text.includes(startTime) && (courtId === '' || text.includes(courtId))) {
            // Find the book button
            const buttons = Array.from(el.querySelectorAll('button'));
            for (const btn of buttons) {
              const btnText = btn.innerText || '';
              if (btnText.includes('预约') || btnText.includes('预订') || btnText.includes('立即')) {
                if (!(btn as HTMLButtonElement).disabled) {
                  (btn as HTMLButtonElement).click();
                  return true;
                }
              }
            }
            // Click the slot itself if no button
            (el as HTMLElement).click();
            return true;
          }
        }
        return false;
      }, courtId, startTime);

      if (!clicked) {
        logger.error('Could not find clickable slot');
        return false;
      }

      // Wait for booking dialog/page to appear
      await this.page.waitForTimeout(2000);

      // Confirm booking (look for confirm button)
      const confirmed = await this.page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const confirmBtn = buttons.find(b =>
          (b.textContent || '').includes('确认') ||
          (b.textContent || '').includes('提交') ||
          (b.textContent || '').includes('立即')
        );
        if (confirmBtn && !(confirmBtn as HTMLButtonElement).disabled) {
          (confirmBtn as HTMLButtonElement).click();
          return true;
        }
        return false;
      });

      if (confirmed) {
        logger.success(`Booking submitted for ${courtId} ${startTime}-${endTime}`);
        await this.page.waitForTimeout(3000);
        return true;
      }

      logger.error('Could not confirm booking');
      return false;
    } catch (err) {
      logger.error(`Booking error: ${err}`);
      return false;
    }
  }

  // ─────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────

  getPage(): Page | null {
    return this.page;
  }
}
