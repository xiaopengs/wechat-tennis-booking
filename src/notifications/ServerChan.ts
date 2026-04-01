// ServerChan / 飞书 Webhook notification service
import { logger } from '../utils/logger.js';

export interface NotifyOptions {
  title: string;
  content: string;
  channel: 'wechat' | 'feishu';
}

export async function sendNotification(
  webhook: string,
  options: NotifyOptions
): Promise<void> {
  const { title, content, channel } = options;

  try {
    if (channel === 'wechat') {
      // Server酱
      await sendServerChan(webhook, title, content);
    } else {
      // 飞书
      await sendFeishu(webhook, title, content);
    }
    logger.success(`Notification sent: ${title}`);
  } catch (err) {
    logger.error(`Failed to send notification: ${err}`);
    throw err;
  }
}

async function sendServerChan(
  webhook: string,
  title: string,
  content: string
): Promise<void> {
  const body = new URLSearchParams({
    text: title,
    desp: content,
  });

  const resp = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!resp.ok) {
    throw new Error(`ServerChan returned ${resp.status}: ${await resp.text()}`);
  }
}

async function sendFeishu(
  webhook: string,
  title: string,
  content: string
): Promise<void> {
  const body = {
    msg_type: 'text',
    content: { text: `${title}\n\n${content}` },
  };

  const resp = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    throw new Error(`Feishu returned ${resp.status}: ${await resp.text()}`);
  }
}

// Convenience wrappers
export function notifySuccess(webhook: string, courtName: string, timeSlot: string, channel: 'wechat' | 'feishu' = 'wechat') {
  return sendNotification(webhook, {
    title: '🎾 预约成功！',
    content: `场地：${courtName}\n时段：${timeSlot}\n请于30分钟内完成支付！`,
    channel,
  });
}

export function notifyAvailable(webhook: string, date: string, courts: string[], channel: 'wechat' | 'feishu' = 'wechat') {
  return sendNotification(webhook, {
    title: '🎾 发现空场！',
    content: `日期：${date}\n可用场地：${courts.join(', ')}\n正在尝试预约...`,
    channel,
  });
}

export function notifyError(webhook: string, err: string, channel: 'wechat' | 'feishu' = 'wechat') {
  return sendNotification(webhook, {
    title: '❌ 预约失败',
    content: `错误：${err}`,
    channel,
  });
}
