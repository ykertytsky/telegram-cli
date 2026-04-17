import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInteractiveViewport,
  getViewportRange,
  measureWrappedLineCount,
} from './output';
import type { TelegramPost } from './types';

function createPost(index: number, content = 'Short body text'): TelegramPost {
  return {
    title: `Post ${index}`,
    link: `https://example.com/posts/${index}`,
    pubDate: '2026-04-17T10:00:00.000Z',
    content,
    source: `source-${index}`,
  };
}

test('getViewportRange centers the active post when possible', () => {
  assert.deepEqual(getViewportRange(9, 4), {
    startPostIndex: 2,
    endPostIndex: 6,
  });
});

test('getViewportRange clamps near the start and end', () => {
  assert.deepEqual(getViewportRange(9, 0), {
    startPostIndex: 0,
    endPostIndex: 4,
  });
  assert.deepEqual(getViewportRange(9, 8), {
    startPostIndex: 4,
    endPostIndex: 8,
  });
});

test('measureWrappedLineCount follows wrapped output width', () => {
  assert.equal(measureWrappedLineCount('alpha beta gamma', 8), 3);
  assert.equal(measureWrappedLineCount('superlongtoken', 5), 3);
});

test('buildInteractiveViewport keeps five posts visible and centered when space allows', () => {
  const posts = Array.from({ length: 7 }, (_, index) =>
    createPost(index + 1, `Body ${index + 1}`),
  );
  const viewport = buildInteractiveViewport(posts, 3, 26, 40);

  assert.equal(viewport.startPostIndex, 1);
  assert.equal(viewport.endPostIndex, 5);
  assert.equal(
    viewport.lines.filter((line) => line.includes('Post') && line.includes('of')).length,
    5,
  );
  assert.ok(viewport.lines.length <= 26);
  assert.ok(viewport.lines.some((line) => line.startsWith('> Post 4 of 7')));
  assert.ok(viewport.lines.some((line) => line.includes('Body 4')));
});

test('buildInteractiveViewport preserves the active description when rows are tight', () => {
  const posts = Array.from({ length: 5 }, (_, index) =>
    createPost(
      index + 1,
      'This is a longer body that should wrap over multiple lines and force clipping.',
    ),
  );
  const viewport = buildInteractiveViewport(posts, 2, 14, 28);

  assert.ok(viewport.lines.length <= 14);
  assert.equal(
    viewport.lines.filter((line) => line.includes('Post') && line.includes('of')).length,
    5,
  );
  assert.ok(
    viewport.lines.some((line) => line.includes('This is a longer body that')),
  );
  assert.ok(viewport.lines.some((line) => line.endsWith('...')));
  assert.ok(viewport.lines.some((line) => line.startsWith('> Post 3 of 5')));
});
