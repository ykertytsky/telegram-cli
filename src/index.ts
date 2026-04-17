#!/usr/bin/env node

import { Command } from 'commander';
import dotenv from 'dotenv';
import path from 'node:path';
import { printPosts, printPostsInteractive } from './output';
import { progress } from './progress';
import {
  getCachePath,
  getConfigPath,
  readCache,
  readConfig,
  writeCache,
  writeConfig,
} from './state';
import {
  dedupeAndSortPosts,
  fetchChannelPosts,
  filterPostsByDays,
  getCacheTtlMinutes,
  normalizeChannel,
} from './telegram';
import type { TelegramPost } from './types';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const program = new Command();

program
  .name('telegram')
  .description('Read Telegram news through an RSS JSON endpoint')
  .version('0.1.0');

program
  .command('read')
  .description('Fetch and print posts from saved channels')
  .option(
    '--days <days>',
    'Only include posts from the last N days',
    parsePositiveInt,
  )
  .option('-i, --interactive', 'Read posts page by page in terminal')
  .option('--refresh', 'Ignore fresh cache entries and refetch channels')
  .action(
    async (options: {
      days?: number;
      interactive?: boolean;
      refresh?: boolean;
    }) => {
      const config = await readConfig();

      if (config.channels.length === 0) {
        console.error(
          `No channels saved. Add one with: telegram channels add <username>`,
        );
        process.exitCode = 1;
        return;
      }

      const posts = await getPostsFromConfig(
        config.channels,
        Boolean(options.refresh),
      );
      const filteredPosts = filterPostsByDays(posts, options.days);

      if (filteredPosts.length === 0) {
        const suffix = options.days ? ` in last ${options.days} day(s)` : '';
        console.log(`No posts found${suffix}.`);
        return;
      }

      if (options.interactive) {
        await printPostsInteractive(filteredPosts);
        return;
      }

      printPosts(filteredPosts);
    },
  );

const channelsCommand = program
  .command('channels')
  .description('Manage saved Telegram channels');

channelsCommand
  .command('list')
  .description('List saved Telegram channels')
  .action(async () => {
    const config = await readConfig();

    if (config.channels.length === 0) {
      console.log(`No channels saved yet. Config path: ${getConfigPath()}`);
      return;
    }

    console.log(config.channels.join('\n'));
    console.log(`\nConfig path: ${getConfigPath()}`);
  });

channelsCommand
  .command('add')
  .description('Save one or more Telegram channel usernames')
  .argument('<usernames...>', 'Telegram usernames or t.me links')
  .action(async (usernames: string[]) => {
    const config = await readConfig();
    const normalizedChannels = usernames.map(normalizeChannel).filter(Boolean);

    const channels = Array.from(
      new Set([...config.channels, ...normalizedChannels]),
    );

    await writeConfig({ channels });

    console.log(`Saved ${normalizedChannels.length} channel(s).`);
    console.log(channels.join('\n'));
  });

channelsCommand
  .command('remove')
  .description('Remove one or more saved Telegram channel usernames')
  .argument('<usernames...>', 'Telegram usernames or t.me links')
  .action(async (usernames: string[]) => {
    const config = await readConfig();
    const removed = new Set(usernames.map(normalizeChannel).filter(Boolean));
    const channels = config.channels.filter((channel) => !removed.has(channel));

    await writeConfig({ channels });

    console.log(`Remaining channels: ${channels.length}`);
    if (channels.length > 0) {
      console.log(channels.join('\n'));
    }
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});

async function getPostsFromConfig(
  channels: string[],
  refresh: boolean,
): Promise<TelegramPost[]> {
  const cache = await readCache();
  const ttlMilliseconds = getCacheTtlMinutes() * 60 * 1000;
  const cachedPosts: TelegramPost[] = [];
  const channelsToFetch: string[] = [];

  for (const channel of channels) {
    const cachedChannel = cache.channels[channel];

    if (
      !refresh &&
      cachedChannel &&
      isFresh(cachedChannel.fetchedAt, ttlMilliseconds)
    ) {
      cachedPosts.push(...cachedChannel.posts);
      continue;
    }

    channelsToFetch.push(channel);
  }

  if (channelsToFetch.length > 0) {
    const label =
      channelsToFetch.length === 1
        ? channelsToFetch[0]
        : `${channelsToFetch.length} channels`;
    progress(`Fetching ${label}…`);

    await Promise.all(
      channelsToFetch.map(async (channel) => {
        try {
          const posts = await fetchChannelPosts(channel);
          cache.channels[channel] = {
            fetchedAt: new Date().toISOString(),
            posts,
          };
          cachedPosts.push(...posts);
          progress(`  ✓ ${channel} — ${posts.length} post(s)`);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          console.error(`Channel ${channel} failed: ${message}`);

          const fallbackPosts = cache.channels[channel]?.posts ?? [];
          cachedPosts.push(...fallbackPosts);
          if (fallbackPosts.length > 0) {
            progress(
              `  ⚠ ${channel} — using ${fallbackPosts.length} cached post(s)`,
            );
          }
        }
      }),
    );

    await writeCache(cache);
  }

  return dedupeAndSortPosts(cachedPosts);
}

function isFresh(fetchedAt: string, ttlMilliseconds: number): boolean {
  const fetchedTimestamp = Date.parse(fetchedAt);

  if (Number.isNaN(fetchedTimestamp)) {
    return false;
  }

  return Date.now() - fetchedTimestamp <= ttlMilliseconds;
}

function parsePositiveInt(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error('Value must be a positive integer.');
  }

  return parsed;
}
