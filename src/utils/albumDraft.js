export const ALBUM_LIMIT = 500;
export const ALBUM_TITLE_LIMIT = 80;
export const ALBUM_DESCRIPTION_LIMIT = 500;

export function makeAlbumDraft(album = {}) {
  const draft = {
    id: album.id || '',
    title: album.title || '',
    description: album.description || '',
    public: album.public === true,
    items: [],
    cover: album.cover || ''
  };
  setAlbumNames(draft, (album.items || []).map(item => typeof item === 'string' ? item : item?.name));
  return draft;
}

export function setAlbumNames(draft, names) {
  draft.items = [...new Set(names.filter(name => typeof name === 'string' && name))];
  if (!draft.items.includes(draft.cover)) draft.cover = draft.items[0] || '';
}

export function albumDraftKey(draft) {
  return JSON.stringify({
    title:draft.title.trim(), description:draft.description.trim(), public:draft.public,
    items:draft.items, cover:draft.cover
  });
}

export function albumPayload(draft) {
  const title = draft.title.trim(), description = draft.description.trim();
  if (!title || title.length > ALBUM_TITLE_LIMIT) throw Error('请输入 1–80 字的相册名称');
  if (description.length > ALBUM_DESCRIPTION_LIMIT) throw Error('相册说明最多 500 字');
  if (draft.items.length > ALBUM_LIMIT) throw Error('一个相册最多选择 500 张图片');
  if (draft.cover && !draft.items.includes(draft.cover)) throw Error('请选择相册内的图片作为封面');
  return {
    action:'save', ...(draft.id ? {id:draft.id} : {}), title, description,
    public:draft.public, items:[...draft.items], cover:draft.cover
  };
}
