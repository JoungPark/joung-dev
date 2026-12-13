export function getBlogTagKey(permalink: string, allTagsPath: string): string {
  const prefix = allTagsPath.replace(/\/$/, '') + '/';
  return permalink.slice(prefix.length).replace(/\/$/, '');
}

export function withBlogTag(postPermalink: string, tagKey: string): string {
  return `${postPermalink}?${new URLSearchParams({tag: tagKey})}`;
}
