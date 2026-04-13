import type { TelegramPost } from './types';

export function printPosts(posts: TelegramPost[]): void {
  for (const [index, post] of posts.entries()) {
    const parts = [
      `${index + 1}. ${post.title || '(untitled)'}`,
      `Source: ${post.source}`,
      `Date: ${formatDate(post.pubDate)}`,
      `Link: ${post.link}`,
      '',
      post.content || '(no content)',
    ];

    console.log(parts.join('\n'));

    if (index < posts.length - 1) {
      console.log(
        '\n------------------------------------------------------------\n',
      );
    }
  }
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
