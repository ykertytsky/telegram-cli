import readline from 'node:readline/promises';
import type { TelegramPost } from './types';

const INTERACTIVE_MIN_ROWS = 5;
const INTERACTIVE_DEFAULT_ROWS = 24;
const INTERACTIVE_DEFAULT_COLUMNS = 80;
const INTERACTIVE_CHROME_LINES = 7;

interface InteractivePage {
  content: string;
  startPostIndex: number;
  endPostIndex: number;
}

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

  const pages = paginatePosts(
    posts,
    getInteractivePageHeight(),
    getInteractivePageWidth(),
  );
  const reader = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let pageIndex = 0;
  let notice = '';

  try {
    while (true) {
      renderInteractivePage(pages, pageIndex, posts.length, notice);
      notice = '';

      let command = '';

      try {
        command = (await reader.question('Command: ')).trim().toLowerCase();
      } catch (error) {
        if (isPromptAbort(error)) {
          break;
        }

        throw error;
      }

      if (command === '' || command === 'n' || command === 'next') {
        if (pageIndex < pages.length - 1) {
          pageIndex += 1;
        } else {
          notice = 'Already at last page.';
        }
        continue;
      }

      if (command === 'p' || command === 'prev' || command === 'previous') {
        if (pageIndex > 0) {
          pageIndex -= 1;
        } else {
          notice = 'Already at first page.';
        }
        continue;
      }

      if (command === 'f' || command === 'first') {
        pageIndex = 0;
        continue;
      }

      if (command === 'l' || command === 'last') {
        pageIndex = pages.length - 1;
        continue;
      }

      if (command === 'q' || command === 'quit' || command === 'exit') {
        break;
      }

      if (/^\d+$/.test(command)) {
        const requestedPage = Number.parseInt(command, 10);

        if (requestedPage >= 1 && requestedPage <= pages.length) {
          pageIndex = requestedPage - 1;
        } else {
          notice = `Page must be between 1 and ${pages.length}.`;
        }
        continue;
      }

      notice = 'Unknown command. Use Enter/n, p, f, l, q, or page number.';
    }
  } finally {
    reader.close();
  }

  process.stdout.write('\n');
}

function paginatePosts(
  posts: TelegramPost[],
  pageHeight: number,
  pageWidth: number,
): InteractivePage[] {
  const pages: InteractivePage[] = [];
  let currentPage: InteractivePage | undefined;
  let currentLines = 0;

  for (const [index, post] of posts.entries()) {
    const separator = index < posts.length - 1 ? '\n------------------------------------------------------------\n' : '';
    const content = `${formatPost(post)}${separator}`;
    const lineCount = measureWrappedLineCount(content, pageWidth);

    if (!currentPage) {
      currentPage = {
        content: '',
        startPostIndex: index,
        endPostIndex: index,
      };
    }

    if (currentLines > 0 && currentLines + lineCount > pageHeight) {
      pages.push(currentPage);
      currentPage = {
        content: '',
        startPostIndex: index,
        endPostIndex: index,
      };
      currentLines = 0;
    }

    currentPage.content += content;
    currentPage.endPostIndex = index;
    currentLines += lineCount;
  }

  if (currentPage) {
    pages.push(currentPage);
  }

  return pages;
}

function renderInteractivePage(
  pages: InteractivePage[],
  pageIndex: number,
  totalPosts: number,
  notice: string,
): void {
  const page = pages[pageIndex];

  process.stdout.write('\x1B[2J\x1B[H');
  process.stdout.write('telegram read --interactive\n');
  process.stdout.write(
    `Page ${pageIndex + 1}/${pages.length} | Posts ${page.startPostIndex + 1}-${page.endPostIndex + 1} of ${totalPosts}\n`,
  );
  process.stdout.write('Commands: Enter/n next, p previous, f first, l last, <page> jump, q quit\n');

  if (notice) {
    process.stdout.write(`${notice}\n`);
  }

  process.stdout.write(`\n${page.content}\n`);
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
  const rows = process.stdout.rows ?? INTERACTIVE_DEFAULT_ROWS;
  return Math.max(INTERACTIVE_MIN_ROWS, rows - INTERACTIVE_CHROME_LINES);
}

function getInteractivePageWidth(): number {
  const columns = process.stdout.columns ?? INTERACTIVE_DEFAULT_COLUMNS;
  return Math.max(20, columns - 1);
}

function measureWrappedLineCount(value: string, width: number): number {
  return value
    .split('\n')
    .reduce((count, line) => count + Math.max(1, Math.ceil(line.length / width)), 0);
}

function isPromptAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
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
