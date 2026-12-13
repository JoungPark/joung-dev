import type {BlogContent} from '@docusaurus/plugin-content-blog';

export type BlogHomeData = {
  allTopicsPath: string;
  topics: {label: string; permalink: string; count: number}[];
};

export function createBlogHomeData(content: BlogContent, locale: string): BlogHomeData {
  const {blogPosts, blogTags, blogTagsListPath} = content;
  const publishedPostIds = new Set(
    blogPosts.filter(({metadata}) => !metadata.frontMatter.draft).map(({id}) => id),
  );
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

  return {allTopicsPath: blogTagsListPath, topics};
}
