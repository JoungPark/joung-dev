import type {ReactNode} from 'react';
import type {Props} from '@theme/BlogTagsPostsPage';
import OriginalBlogTagsPostsPage from '@theme-original/BlogTagsPostsPage';
import {getBlogTagKey, withBlogTag} from '../../blog/tagNavigation';

export default function BlogTagsPostsPage(props: Props): ReactNode {
  const {items, tag} = props;
  const tagKey = getBlogTagKey(tag.permalink, tag.allTagsPath);
  const taggedItems = items.map(({content: Post}) => ({
    // The theme uses this metadata for both the title link and the read-more link.
    content: Object.assign(
      () => <Post />,
      {
        ...Post,
        metadata: {...Post.metadata, permalink: withBlogTag(Post.metadata.permalink, tagKey)},
      },
    ),
  }));

  return <OriginalBlogTagsPostsPage {...props} items={taggedItems} />;
}
