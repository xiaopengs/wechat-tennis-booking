// Logger utility with colored output

type LogLevel = 'info' | 'warn' | 'error' | 'debug' | 'success';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

const FG = {
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  red:    '\x1b[31m',
  blue:   '\x1b[34m',
  cyan:   '\x1b[36m',
  white:  '\x1b[37m',
  gray:   '\x1b[90m',
};

const LEVEL_TAG: Record<LogLevel, string> = {
  info:    'INFO',
  warn:    'WARN',
  error:   'ERROR',
  debug:   'DEBUG',
  success: ' OK  ',
};

const LEVEL_FG: Record<LogLevel, string> = {
  info:    FG.cyan,
  warn:    FG.yellow,
  error:   FG.red,
  debug:   FG.gray,
  success: FG.green,
};

const LEVEL_PREFIX: Record<LogLevel, string> = {
  info:    '🎾',
  warn:    '⚠️ ',
  error:   '❌',
  debug:   '🔍',
  success: '✅',
};

function timestamp(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return `${FG.gray}${h}:${m}:${s}${RESET}`;
}

export function log(
  level: LogLevel,
  message: string,
  ...args: unknown[]
): void {
  const tag = LEVEL_TAG[level];
  const fg = LEVEL_FG[level];
  const prefix = LEVEL_PREFIX[level];
  const ts = timestamp();

  const prefixStr = `${ts} ${fg}${BOLD}[${tag}]${RESET}`;
  const msgStr = `${prefix} ${message}`;

  const full = args.length > 0
    ? `${prefixStr} ${msgStr} ${args.map(a => String(a)).join(' ')}`
    : `${prefixStr} ${msgStr}`;

  if (level === 'error') {
    console.error(full);
  } else {
    console.log(full);
  }
}

export const logger = {
  info:  (msg: string, ...args: unknown[]) => log('info', msg, ...args),
  warn:  (msg: string, ...args: unknown[]) => log('warn', msg, ...args),
  error: (msg: string, ...args: unknown[]) => log('error', msg, ...args),
  debug: (msg: string, ...args: unknown[]) => log('debug', msg, ...args),
  success: (msg: string, ...args: unknown[]) => log('success', msg, ...args),
};
