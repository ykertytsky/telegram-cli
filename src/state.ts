import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { TelegramCache, TelegramCliConfig } from './types';

const PROJECT_DIR = path.resolve(__dirname, '..');
const STATE_DIR = path.join(PROJECT_DIR, '.telegram-cli');
const CONFIG_PATH = path.join(STATE_DIR, 'config.json');
const CACHE_PATH = path.join(STATE_DIR, 'cache.json');

const DEFAULT_CONFIG: TelegramCliConfig = {
  channels: [],
};

const DEFAULT_CACHE: TelegramCache = {
  channels: {},
};

async function ensureStateDir(): Promise<void> {
  await mkdir(STATE_DIR, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf8');
    return JSON.parse(content) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return fallback;
    }

    throw new Error(`Failed to read JSON file: ${filePath}`);
  }
}

async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  await ensureStateDir();
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function readConfig(): Promise<TelegramCliConfig> {
  return readJsonFile(CONFIG_PATH, DEFAULT_CONFIG);
}

export async function writeConfig(config: TelegramCliConfig): Promise<void> {
  await writeJsonFile(CONFIG_PATH, config);
}

export async function readCache(): Promise<TelegramCache> {
  return readJsonFile(CACHE_PATH, DEFAULT_CACHE);
}

export async function writeCache(cache: TelegramCache): Promise<void> {
  await writeJsonFile(CACHE_PATH, cache);
}

export function getConfigPath(): string {
  return CONFIG_PATH;
}

export function getCachePath(): string {
  return CACHE_PATH;
}
