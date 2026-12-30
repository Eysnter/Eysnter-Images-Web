export function folderRows(folders, expanded) {
  const tree=new Map();
  for(const path of folders || []) {
    const parts=String(path).split('/').filter(Boolean);
    let children=tree;
    for(const part of parts) {
      if(!children.has(part)) children.set(part,new Map());
      children=children.get(part);
    }
  }
  const rows=[];
  function visit(children,parent,depth) {
    for(const [name,next] of [...children].sort(([a],[b])=>a.localeCompare(b,'zh-CN'))) {
      const path=parent?parent+'/'+name:name;
      rows.push({path,name,depth,hasChildren:next.size>0});
      if(expanded.has(path)) visit(next,path,depth+1);
    }
  }
  visit(tree,'',0);
  return rows;
}
export function pickerParams({page,pageSize,folder,recursive=false,query='',status='all',sort='new',format=''}) {
  return {page,pageSize,...(folder==null?{}:{dir:folder}),recursive,search:query.trim(),status,sort,format};
}
export function toggleNames(current, names, max=Infinity) {
  const ids=new Set(names);
  if(!ids.size)return [...current];
  if([...ids].every(name=>current.includes(name)))return current.filter(name=>!ids.has(name));
  const next=[...new Set([...current,...ids])];
  return next.length<=max?next:[...current];
}
export function selectedPage(names,query,page,pageSize) {
  const filtered=names.filter(name=>name.toLowerCase().includes(query.trim().toLowerCase()));
  return {names:filtered.slice((page-1)*pageSize,page*pageSize),totalCount:filtered.length};
}
