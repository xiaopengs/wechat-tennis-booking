// YAML config loader
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';
import type { AppConfig } from '../types/index.js';

const CONFIG_PATHS = [
  path.join(process.cwd(), 'config', 'config.yaml'),
  path.join(process.cwd(), 'config.yaml'),
  path.join(__dirname, '..', '..', 'config', 'config.yaml'),
  path.join(process.env.HOME || '/root', '.wechat-tennis-booking', 'config.yaml'),
];

export function loadConfig(configPath?: string): AppConfig {
  let foundPath: string | undefined;
  let raw = '';

  if (configPath) {
    if (!fs.existsSync(configPath)) {
      throw new Error(`Config file not found: ${configPath}`);
    }
    foundPath = configPath;
    raw = fs.readFileSync(foundPath, 'utf-8');
  } else {
    for (const p of CONFIG_PATHS) {
      if (fs.existsSync(p)) {
        foundPath = p;
        raw = fs.readFileSync(p, 'utf-8');
        break;
      }
    }
  }

  if (!foundPath) {
    throw new Error(
      `Config file not found. Tried: ${CONFIG_PATHS.join(', ')}\n` +
      `Run: cp config/config.example.yaml config/config.yaml`
    );
  }

  try {
    const config = yaml.parse(raw) as AppConfig;
    validateConfig(config);
    return config;
  } catch (err) {
    throw new Error(`Failed to parse config at ${foundPath}: ${err}`);
  }
}

function validateConfig(config: AppConfig): void {
  if (!config.accounts || config.accounts.length === 0) {
    throw new Error('Config must have at least one account');
  }
  if (!config.targets || config.targets.length === 0) {
    throw new Error('Config must have at least one target');
  }
  if (!config.notifications?.webhook) {
    throw new Error('Config must have a notification webhook configured');
  }
}

export function getAccountConfig(config: AppConfig, name: string) {
  const account = config.accounts.find(a => a.name === name);
  if (!account) {
    throw new Error(`Account not found: ${name}. Available: ${config.accounts.map(a => a.name).join(', ')}`);
  }
  return account;
}
