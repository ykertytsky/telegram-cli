import * as readline from 'node:readline';
import type { TelegramPost } from './types';

const INTERACTIVE_MIN_ROWS = 6;
const INTERACTIVE_DEFAULT_ROWS = 24;
const INTERACTIVE_DEFAULT_COLUMNS = 80;
const INTERACTIVE_CHROME_LINES = 4;
const INTERACTIVE_WINDOW_SIZE = 5;

interface InteractiveViewport {
  lines: string[];
  startPostIndex: number;
  endPostIndex: number;
}

interface Keypress {
  ctrl?: boolean;
  meta?: boolean;
  name?: string;
  sequence?: string;
  shift?: boolean;
}

type InteractiveAction =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'quit'
  | 'unknown';

export function printPosts(posts: TelegramPost[]): void {
  for (const [index, post] of posts.entries()) {
    console.log(formatPost(post));

    if (index < posts.length - 1) {
      console.log(
        '\n------------------------------------------------------------\n',
      );
    }
  }
}

export async function printPostsInteractive(posts: TelegramPost[]): Promise<void> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Interactive mode requires stdin and stdout to be TTY terminals.');
  }

  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();

  let activePostIndex = 0;
  let notice = '';

  try {
    process.stdout.write('\x1B[?25l');

    while (true) {
      renderInteractivePage(posts, activePostIndex, notice);
      notice = '';

      const action = await waitForInteractiveAction();

      if (action === 'quit') {
        break;
      }

      if (action === 'next') {
        if (activePostIndex < posts.length - 1) {
          activePostIndex += 1;
        } else {
          notice = 'Already at last post.';
        }
        continue;
      }

      if (action === 'previous') {
        if (activePostIndex > 0) {
          activePostIndex -= 1;
        } else {
          notice = 'Already at first post.';
        }
        continue;
      }

      if (action === 'first') {
        activePostIndex = 0;
        continue;
      }

      if (action === 'last') {
        activePostIndex = posts.length - 1;
        continue;
      }

      notice = 'Use Up/Down or j/k to move, g/G for first/last, and q to quit.';
    }
  } finally {
    process.stdin.setRawMode(false);
    process.stdout.write('\x1B[?25h');
  }

  process.stdout.write('\n');
}

function renderInteractivePage(
  posts: TelegramPost[],
  activePostIndex: number,
  notice: string,
): void {
  const rows = getInteractiveRows();
  const width = getInteractivePageWidth();
  const viewport = buildInteractiveViewport(
    posts,
    activePostIndex,
    Math.max(1, rows - INTERACTIVE_CHROME_LINES),
    width,
  );

  process.stdout.write('\x1B[2J\x1B[H');
  process.stdout.write('telegram read --interactive\n');
  process.stdout.write(
    `Post ${activePostIndex + 1}/${posts.length} | Window ${viewport.startPostIndex + 1}-${viewport.endPostIndex + 1} of ${posts.length}\n`,
  );
  process.stdout.write('Keys: Up/Down or j/k move, g/G jump, q quit\n');
  process.stdout.write(`${notice}\n`);
  process.stdout.write(`${viewport.lines.join('\n')}\n`);
}

function formatPost(post: TelegramPost): string {
  const parts = [
    `Source: ${post.source}`,
    `Date: ${formatDate(post.pubDate)}`,
    `Link: ${post.link}`,
    '',
    post.content || '(no content)',
  ];

  return parts.join('\n');
}

function getInteractivePageHeight(): number {
  return Math.max(INTERACTIVE_MIN_ROWS, getInteractiveRows() - INTERACTIVE_CHROME_LINES);
}

function getInteractivePageWidth(): number {
  const columns = process.stdout.columns ?? INTERACTIVE_DEFAULT_COLUMNS;
  return Math.max(20, columns - 1);
}

function getInteractiveRows(): number {
  return process.stdout.rows ?? INTERACTIVE_DEFAULT_ROWS;
}

export function measureWrappedLineCount(value: string, width: number): number {
  return wrapText(value, width).length;
}

function formatDate(value: string): string {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getViewportRange(
  totalPosts: number,
  activePostIndex: number,
  windowSize = INTERACTIVE_WINDOW_SIZE,
): { startPostIndex: number; endPostIndex: number } {
  if (totalPosts === 0) {
    return { startPostIndex: 0, endPostIndex: 0 };
  }

  const clampedActive = Math.max(0, Math.min(activePostIndex, totalPosts - 1));
  const visiblePosts = Math.min(windowSize, totalPosts);
  const preferredStart = clampedActive - Math.floor(visiblePosts / 2);
  const maxStart = Math.max(0, totalPosts - visiblePosts);
  const startPostIndex = Math.max(0, Math.min(preferredStart, maxStart));

  return {
    startPostIndex,
    endPostIndex: startPostIndex + visiblePosts - 1,
  };
}

export function buildInteractiveViewport(
  posts: TelegramPost[],
  activePostIndex: number,
  maxRows: number,
  width: number,
): InteractiveViewport {
  const range = getViewportRange(posts.length, activePostIndex);

  if (posts.length === 0) {
    return {
      lines: centerViewportLines(['No posts available.'], maxRows),
      startPostIndex: 0,
      endPostIndex: 0,
    };
  }

  const visiblePosts = posts.slice(range.startPostIndex, range.endPostIndex + 1);
  const activeOffset = activePostIndex - range.startPostIndex;
  const previewIndices = getVisiblePreviewIndices(visiblePosts.length, activeOffset, maxRows);
  const previewRowCount = previewIndices.filter((index) => index !== activeOffset).length;
  const availableActiveRows = Math.max(1, maxRows - previewRowCount);
  const activeLines = formatActivePostLines(
    visiblePosts[activeOffset],
    activePostIndex,
    posts.length,
    availableActiveRows,
    width,
  );

  const lines = visiblePosts.flatMap((post, offset) => {
    if (!previewIndices.includes(offset)) {
      return [];
    }

    if (offset === activeOffset) {
      return activeLines;
    }

    return [formatPreviewLine(post, range.startPostIndex + offset, posts.length, width)];
  });

  return {
    lines: centerViewportLines(lines, maxRows),
    startPostIndex: range.startPostIndex,
    endPostIndex: range.endPostIndex,
  };
}

function centerViewportLines(lines: string[], maxRows: number): string[] {
  if (lines.length >= maxRows) {
    return lines.slice(0, maxRows);
  }

  const topPadding = Math.floor((maxRows - lines.length) / 2);
  return [
    ...Array.from({ length: topPadding }, () => ''),
    ...lines,
  ];
}

function appendEllipsis(lines: string[], width: number): string[] {
  const output = [...lines];

  for (let index = output.length - 1; index >= 0; index -= 1) {
    if (output[index].trim().length === 0) {
      continue;
    }

    output[index] = truncateWithEllipsis(output[index], width);
    return output;
  }

  if (output.length === 0) {
    return ['...'];
  }

  output[output.length - 1] = truncateWithEllipsis('', width);
  return output;
}

function getVisiblePreviewIndices(
  totalVisiblePosts: number,
  activeOffset: number,
  maxRows: number,
): number[] {
  const visible = new Set<number>([activeOffset]);
  let left = activeOffset - 1;
  let right = activeOffset + 1;

  while (visible.size < totalVisiblePosts && visible.size < maxRows) {
    if (left >= 0) {
      visible.add(left);
      left -= 1;
    }

    if (visible.size >= totalVisiblePosts || visible.size >= maxRows) {
      break;
    }

    if (right < totalVisiblePosts) {
      visible.add(right);
      right += 1;
    }
  }

  return Array.from(visible).sort((leftIndex, rightIndex) => leftIndex - rightIndex);
}

function formatActivePostLines(
  post: TelegramPost,
  postIndex: number,
  totalPosts: number,
  maxRows: number,
  width: number,
): string[] {
  const header = `> Post ${postIndex + 1} of ${totalPosts}`;
  const fullLines = [
    ...wrapText(header, width),
    ...wrapText(formatPost(post), width),
  ];

  if (fullLines.length <= maxRows) {
    return fullLines;
  }

  return appendEllipsis(fullLines.slice(0, maxRows), width);
}

function formatPreviewLine(
  post: TelegramPost,
  postIndex: number,
  totalPosts: number,
  width: number,
): string {
  const previewText = [
    `Post ${postIndex + 1} of ${totalPosts}`,
    post.source,
    formatDate(post.pubDate),
    getPreviewText(post.content),
  ]
    .filter((part) => part.length > 0)
    .join(' | ');

  return truncateWithEllipsis(previewText, width);
}

function getPreviewText(value: string): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length > 0 ? normalized : '(no content)';
}

function truncateWithEllipsis(value: string, width: number): string {
  if (width <= 3) {
    return '.'.repeat(Math.max(1, width));
  }

  if (value.length === 0) {
    return '...';
  }

  if (value.length + 3 <= width) {
    return `${value}...`;
  }

  return `${value.slice(0, width - 3)}...`;
}

export function wrapText(value: string, width: number): string[] {
  const safeWidth = Math.max(1, width);
  const wrappedLines: string[] = [];

  for (const paragraph of value.split('\n')) {
    if (paragraph.length === 0) {
      wrappedLines.push('');
      continue;
    }

    const words = paragraph.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      if (word.length === 0) {
        continue;
      }

      if (currentLine.length === 0) {
        if (word.length <= safeWidth) {
          currentLine = word;
          continue;
        }

        wrappedLines.push(...splitLongWord(word, safeWidth));
        continue;
      }

      const candidate = `${currentLine} ${word}`;
      if (candidate.length <= safeWidth) {
        currentLine = candidate;
        continue;
      }

      wrappedLines.push(currentLine);
      if (word.length <= safeWidth) {
        currentLine = word;
        continue;
      }

      const chunks = splitLongWord(word, safeWidth);
      wrappedLines.push(...chunks.slice(0, -1));
      currentLine = chunks[chunks.length - 1];
    }

    if (currentLine.length > 0) {
      wrappedLines.push(currentLine);
    }
  }

  return wrappedLines.length > 0 ? wrappedLines : [''];
}

function splitLongWord(value: string, width: number): string[] {
  const chunks: string[] = [];

  for (let index = 0; index < value.length; index += width) {
    chunks.push(value.slice(index, index + width));
  }

  return chunks;
}

function waitForInteractiveAction(): Promise<InteractiveAction> {
  return new Promise((resolve) => {
    const handleKeypress = (_value: string, key: Keypress) => {
      process.stdin.off('keypress', handleKeypress);
      resolve(mapKeypressToAction(key));
    };

    process.stdin.on('keypress', handleKeypress);
  });
}

function mapKeypressToAction(key: Keypress): InteractiveAction {
  if (key.ctrl && key.name === 'c') {
    return 'quit';
  }

  if (key.name === 'up' || key.name === 'k') {
    return 'previous';
  }

  if (key.name === 'down' || key.name === 'j') {
    return 'next';
  }

  if (key.name === 'home' || key.name === 'g') {
    return key.shift || key.sequence === 'G' ? 'last' : 'first';
  }

  if (key.name === 'end') {
    return 'last';
  }

  if (key.name === 'q') {
    return 'quit';
  }

  return 'unknown';
}
