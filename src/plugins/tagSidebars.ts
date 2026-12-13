import {relative, sep} from 'node:path';
import type {BlogContent, BlogSidebar} from '@docusaurus/plugin-content-blog';
import type {PluginContentLoadedActions} from '@docusaurus/types';

export async function createTagSidebarActions(
  content: BlogContent,
  actions: PluginContentLoadedActions,
  generatedFilesDir: string,
): Promise<PluginContentLoadedActions> {
  const sidebarModulesByRoute = new Map<string, string>();

  for (const [index, tag] of Object.values(content.blogTags).entries()) {
    const tagPostIds = new Set(tag.items);
    const sidebar: BlogSidebar = {
      title: `${tag.label} posts`,
      items: content.blogPosts
        .filter(({id}) => tagPostIds.has(id))
        .map(({metadata}) => ({
          title: metadata.frontMatter.sidebar_label ?? metadata.title,
          permalink: metadata.permalink,
          date: metadata.date,
          // Docusaurus has already applied visibility rules to tag.items.
          unlisted: false,
        })),
    };
    const sidebarFile = await actions.createData(`tag-sidebar-${index}.json`, sidebar);
    const sidebarPath = relative(generatedFilesDir, sidebarFile).split(sep).join('/');
    for (const {metadata} of tag.pages) {
      sidebarModulesByRoute.set(metadata.permalink, `@generated/${sidebarPath}`);
    }
  }

  return {
    ...actions,
    addRoute(route) {
      const sidebar = sidebarModulesByRoute.get(route.path);
      actions.addRoute(sidebar ? {...route, modules: {...route.modules, sidebar}} : route);
    },
  };
}
