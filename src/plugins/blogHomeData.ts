import type {BlogContent} from '@docusaurus/plugin-content-blog';

const RECENT_POST_LIMIT = 5;

export type BlogHomeData = {
  allTopicsPath: string;
  recentPosts: {title: string; permalink: string; date: string}[];
  topics: {label: string; permalink: string; count: number}[];
};

export function createBlogHomeData(content: BlogContent, locale: string): BlogHomeData {
  const {blogPosts, blogTags, blogTagsListPath} = content;
  const publishedPosts = blogPosts.filter(({metadata}) => !metadata.frontMatter.draft);
  const publishedPostIds = new Set(publishedPosts.map(({id}) => id));
  const recentPosts = publishedPosts
    .map(({metadata}) => ({
      title: metadata.title,
      permalink: metadata.permalink,
      date: metadata.date.toISOString(),
    }))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, RECENT_POST_LIMIT);
  const topics = Object.values(blogTags)
    .filter(({unlisted}) => !unlisted)
    .map(({label, permalink, items}) => ({
      label,
      permalink,
      count: items.filter((id) => publishedPostIds.has(id)).length,
    }))
    .filter(({count}) => count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, locale))
    .slice(0, 10);

  return {allTopicsPath: blogTagsListPath, recentPosts, topics};
}
