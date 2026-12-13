import type {ReactNode} from 'react';
import {useLocation} from '@docusaurus/router';
import useIsBrowser from '@docusaurus/useIsBrowser';
import type {BlogSidebar} from '@docusaurus/plugin-content-blog';
import type {Props} from '@theme/BlogPostPage';
import OriginalBlogPostPage from '@theme-original/BlogPostPage';

type BlogPostPageProps = Props & {
  tagSidebars?: Record<string, BlogSidebar>;
};

export default function BlogPostPage({tagSidebars, ...props}: BlogPostPageProps): ReactNode {
  const {search} = useLocation();
  const isBrowser = useIsBrowser();
  // The static HTML is shared by the canonical URL and every tag view of the post.
  const tag = isBrowser ? new URLSearchParams(search).get('tag') : null;
  const sidebar = tag && tagSidebars && Object.hasOwn(tagSidebars, tag)
    ? tagSidebars[tag]
    : props.sidebar;

  return <OriginalBlogPostPage {...props} sidebar={sidebar} />;
}
