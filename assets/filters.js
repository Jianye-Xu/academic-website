export const publicationTags = ['Learning', 'Safe Control', 'CAVs'];

// No active filter shows everything. "Selected" narrows to selected papers;
// active tags show papers with any of them.
export function matchesPublication(publication, { selected, tags }) {
  return (!selected || publication.selected) && (tags.length === 0 || tags.some(tag => publication.tags.includes(tag)));
}

export function readFilters(search) {
  const params = new URLSearchParams(search);
  // Preserve shared links from before the tag rename (area=, MARL).
  const raw = (params.get('tag') ?? params.get('area') ?? '').split(',').map(tag => tag === 'MARL' ? 'Learning' : tag);
  return {
    selected: params.get('type') === 'selected',
    tags: publicationTags.filter(tag => raw.includes(tag)),
  };
}

export function writeFilters(url, { selected, tags }) {
  url.searchParams.delete('area');
  if (selected) url.searchParams.set('type', 'selected');
  else url.searchParams.delete('type');
  if (tags.length) url.searchParams.set('tag', tags.join(','));
  else url.searchParams.delete('tag');
  return url;
}
