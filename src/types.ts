export interface TelegramPost {
  title: string;
  link: string;
  pubDate: string;
  content: string;
  source: string;
}

export interface RssItem {
  id: string;
  url: string;
  title: string;
  content_html: string;
  summary: string;
  date_published: string;
}

export interface RssFeed {
  version: string;
  title: string;
  home_page_url: string;
  description: string;
  items: RssItem[];
}

export interface TelegramCliConfig {
  channels: string[];
}

export interface CachedChannelPosts {
  fetchedAt: string;
  posts: TelegramPost[];
}

export interface TelegramCache {
  channels: Record<string, CachedChannelPosts>;
}
