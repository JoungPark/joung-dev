import blogPlugin, {
  type BlogContent,
  type PluginOptions,
} from '@docusaurus/plugin-content-blog';
import type {LoadContext, Plugin} from '@docusaurus/types';
import {createBlogHomeData} from './blogHomeData';
import {createTagSidebarActions} from './tagSidebars';

export {validateOptions} from '@docusaurus/plugin-content-blog';

export default async function siteBlogPlugin(
  context: LoadContext,
  options: PluginOptions,
): Promise<Plugin<BlogContent>> {
  const blog = await blogPlugin(context, options);

  return {
    ...blog,
    async contentLoaded({content, actions}) {
      actions.setGlobalData(createBlogHomeData(content, context.i18n.currentLocale));
      const actionsWithTagSidebars = await createTagSidebarActions(
        content,
        actions,
        context.generatedFilesDir,
      );
      await blog.contentLoaded?.({content, actions: actionsWithTagSidebars});
    },
  };
}
