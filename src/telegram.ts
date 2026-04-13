import type { RssFeed, TelegramPost } from './types';

const TELEGRAM_CHANNEL_ENDPOINT = '/telegram/channel/';

export function getBaseUrl(): string {
  const baseUrl = process.env.TELEGRAM_RSS_BASE_URL ?? process.env.BASE_URL;

  if (!baseUrl) {
    throw new Error(
      'Set TELEGRAM_RSS_BASE_URL in telegram-cli/.env before reading posts.',
    );
  }

  return baseUrl.replace(/\/$/, '');
}

function getRssAccessKey(): string | undefined {
  const raw =
    process.env.TELEGRAM_RSS_ACCESS_KEY ??
    process.env.RSSHub_ACCESS_KEY ??
    process.env.RSSHUB_ACCESS_KEY;

  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function buildTelegramChannelJsonUrl(normalizedChannel: string): string {
  const pathUrl = `${getBaseUrl()}${TELEGRAM_CHANNEL_ENDPOINT}${encodeURIComponent(normalizedChannel)}`;
  const url = new URL(pathUrl);
  url.searchParams.set('format', 'json');
  const accessKey = getRssAccessKey();
  if (accessKey) {
    url.searchParams.set('key', accessKey);
  }
  return url.toString();
}

function redactUrlForLog(urlString: string): string {
  try {
    const parsed = new URL(urlString);
    if (parsed.searchParams.has('key')) {
      parsed.searchParams.set('key', '***');
    }
    return parsed.toString();
  } catch {
    return urlString.replace(/([?&])key=[^&]*/i, '$1key=***');
  }
}

export function getCacheTtlMinutes(): number {
  const rawValue = process.env.TELEGRAM_CACHE_TTL_MINUTES;

  if (!rawValue) {
    return 10;
  }

  const parsedValue = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsedValue) || parsedValue <= 0 ? 10 : parsedValue;
}

export function normalizeChannel(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\/(t\.me|telegram\.me|telegram\.org)\/s?\//, '')
    .replace(/^tg:\/\//, '')
    .replace(/^s\//, '')
    .replace(/^@/, '')
    .replace(/^\/+/, '')
    .split(/[/?#]/, 1)[0]
    .trim();
}

export function cleanupHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9A-Fa-f]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    );
}

export async function fetchChannelPosts(
  channel: string,
): Promise<TelegramPost[]> {
  const normalizedChannel = normalizeChannel(channel);

  if (!normalizedChannel) {
    return [];
  }

  const url = buildTelegramChannelJsonUrl(normalizedChannel);
  const safeUrl = redactUrlForLog(url);
  let response: Response;

  try {
    response = await fetch(url);
  } catch (error) {
    const detail = formatFetchFailure(error);
    throw new Error(`Failed to reach RSS service at ${safeUrl} — ${detail}`);
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch ${normalizedChannel}: ${response.status} ${response.statusText} (${safeUrl})`,
    );
  }

  const data = (await response.json()) as RssFeed;

  if (!Array.isArray(data.items)) {
    return [];
  }

  return data.items.map((item) => ({
    title: item.title,
    link: item.url,
    pubDate: item.date_published,
    content: cleanupHtml(item.content_html),
    source: normalizedChannel,
  }));
}

export function dedupeAndSortPosts(posts: TelegramPost[]): TelegramPost[] {
  const seenLinks = new Set<string>();

  return posts
    .filter((post) => {
      if (seenLinks.has(post.link)) {
        return false;
      }

      seenLinks.add(post.link);
      return true;
    })
    .sort(
      (left, right) =>
        parseTimestamp(right.pubDate) - parseTimestamp(left.pubDate),
    );
}

export function filterPostsByDays(
  posts: TelegramPost[],
  days?: number,
): TelegramPost[] {
  if (!days) {
    return posts;
  }

  const threshold = Date.now() - days * 24 * 60 * 60 * 1000;
  return posts.filter((post) => parseTimestamp(post.pubDate) >= threshold);
}

function parseTimestamp(input: string): number {
  const timestamp = Date.parse(input);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatFetchFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }

  const cause = error.cause;
  if (cause instanceof Error && cause.message) {
    return `${error.message}: ${cause.message}`;
  }

  return error.message;
}
