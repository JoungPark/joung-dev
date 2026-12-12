import {relative, sep} from 'node:path';
import blogPlugin, {
  type BlogContent,
  type BlogSidebar,
  type PluginOptions,
} from '@docusaurus/plugin-content-blog';
import type {LoadContext, Plugin} from '@docusaurus/types';

export {validateOptions} from '@docusaurus/plugin-content-blog';

export default async function blogWithTagSidebars(
  context: LoadContext,
  options: PluginOptions,
): Promise<Plugin<BlogContent>> {
  const blog = await blogPlugin(context, options);

  return {
    ...blog,
    async contentLoaded({content, actions}) {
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
        const sidebarPath = relative(context.generatedFilesDir, sidebarFile).split(sep).join('/');
        for (const {metadata} of tag.pages) {
          sidebarModulesByRoute.set(metadata.permalink, `@generated/${sidebarPath}`);
        }
      }

      await blog.contentLoaded?.({
        content,
        actions: {
          ...actions,
          addRoute(route) {
            const sidebar = sidebarModulesByRoute.get(route.path);
            actions.addRoute(
              sidebar ? {...route, modules: {...route.modules, sidebar}} : route,
            );
          },
        },
      });
    },
  };
}
