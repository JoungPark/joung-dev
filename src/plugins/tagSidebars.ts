import {relative, sep} from 'node:path';
import type {BlogContent, BlogSidebar} from '@docusaurus/plugin-content-blog';
import type {PluginContentLoadedActions} from '@docusaurus/types';
import {getBlogTagKey, withBlogTag} from '../blog/tagNavigation';

type SidebarModules = {
  sidebar?: string;
  tagSidebars?: Record<string, string>;
};

export async function createTagSidebarActions(
  content: BlogContent,
  actions: PluginContentLoadedActions,
  generatedFilesDir: string,
): Promise<PluginContentLoadedActions> {
  const {blogPosts, blogTags, blogTagsListPath} = content;
  const sidebarsByPage = new Map<string, SidebarModules>();

  for (const tag of Object.values(blogTags)) {
    const tagKey = getBlogTagKey(tag.permalink, blogTagsListPath);
    const tagPostIds = new Set(tag.items);
    const taggedPosts = blogPosts.filter((post) => tagPostIds.has(post.id));
    const sidebar: BlogSidebar = {
      title: `${tag.label} posts`,
      items: taggedPosts.map(({metadata}) => ({
        title: metadata.frontMatter.sidebar_label ?? metadata.title,
        permalink: withBlogTag(metadata.permalink, tagKey),
        date: metadata.date,
        // Docusaurus has already applied visibility rules to tag.items.
        unlisted: false,
      })),
    };

    const sidebarFile = await actions.createData(
      `tag-sidebar-${encodeURIComponent(tagKey)}.json`,
      sidebar,
    );
    const sidebarPath = relative(generatedFilesDir, sidebarFile).split(sep).join('/');
    const sidebarModule = `@generated/${sidebarPath}`;

    // All pages of a tag listing use the same sidebar.
    for (const page of tag.pages) {
      sidebarsByPage.set(page.metadata.permalink, {sidebar: sidebarModule});
    }

    // A post can be opened from any of its tags.
    for (const post of taggedPosts) {
      const postPath = post.metadata.permalink;
      const tagSidebars = sidebarsByPage.get(postPath)?.tagSidebars;
      sidebarsByPage.set(postPath, {
        tagSidebars: {...tagSidebars, [tagKey]: sidebarModule},
      });
    }
  }

  return {
    ...actions,
    addRoute(route) {
      const sidebars = sidebarsByPage.get(route.path);
      if (!sidebars) {
        actions.addRoute(route);
        return;
      }
      actions.addRoute({...route, modules: {...route.modules, ...sidebars}});
    },
  };
}
