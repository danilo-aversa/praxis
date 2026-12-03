import type { DatabaseSync } from 'node:sqlite';
import type { Collection,CollectionItem,ResourceRef } from '../../shared/content.ts';
import { LearningService,tx } from '../learning/service.ts';
import { id,obj,insist,text,expected,version,newId,pagination,page } from './validation.ts';
const favorites='favorites';
function resource(v:unknown):ResourceRef{
  insist(v&&typeof v==='object','Invalid resource reference');
  if((v as {kind:unknown}).kind==='concept'){const a=obj(v,['kind','conceptId']);return {kind:'concept',conceptId:id(a.conceptId)};}
  const a=obj(v,['kind','courseId','revisionId']);insist(a.kind==='course','Unknown resource type');return {kind:'course',courseId:id(a.courseId),revisionId:id(a.revisionId)};
}
export class CollectionsService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService){}
  private row(v:unknown){const row=this.db.prepare('SELECT c.*,(SELECT count(*) FROM content_memberships m WHERE m.collection_id=c.id) AS count FROM content_collections c WHERE id=?').get(id(v));insist(row,'Collection not found');return row as unknown as Collection;}
  listCollections(offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page(this.db.prepare('SELECT c.*,(SELECT count(*) FROM content_memberships m WHERE m.collection_id=c.id) AS count FROM content_collections c ORDER BY name COLLATE NOCASE,id LIMIT ? OFFSET ?').all(n+1,o) as unknown as Collection[],o,n);}
  saveCollection(value:unknown,existing?:unknown){
    const name=text(value,200),prev=existing===undefined?undefined:expected(existing),cid=prev?.id??newId('collection');
    if(prev)insist(this.row(cid).version===prev.version,'Collection version conflict');
    this.db.prepare('INSERT INTO content_collections VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,version=excluded.version').run(cid,name,prev?prev.version+1:1);return this.row(cid);
  }
  deleteCollection(v:unknown,ver:unknown){const c=this.row(v);insist(c.version===version(ver),'Collection version conflict');tx(this.db,()=>{this.db.prepare('DELETE FROM content_memberships WHERE collection_id=?').run(c.id);this.db.prepare('DELETE FROM content_collections WHERE id=?').run(c.id);});}
  private item(r:ResourceRef):CollectionItem{
    if(r.kind==='concept'){const c=this.db.prepare("SELECT json_extract(payload,'$.label') AS title FROM kb_concepts WHERE id=?").get(r.conceptId);return {resource:r,title:c?String(c.title):r.conceptId,available:!!c};}
    try{const c=this.learning.getCourse(r.courseId,r.revisionId);return {resource:r,title:c.title,available:c.available};}catch{return {resource:r,title:r.courseId+' @ '+r.revisionId,available:false};}
  }
  private list(cid:string,offset?:unknown,limit?:unknown){const [o,n]=pagination(offset,limit);return page(this.db.prepare('SELECT resource FROM content_memberships WHERE collection_id=? ORDER BY resource LIMIT ? OFFSET ?').all(cid,n+1,o).map(r=>this.item(JSON.parse(String(r.resource)) as ResourceRef)),o,n);}
  listCollectionItems(v:unknown,offset?:unknown,limit?:unknown){return this.list(this.row(v).id,offset,limit);}
  listFavorites(offset?:unknown,limit?:unknown){return this.list(favorites,offset,limit);}
  private set(cid:string,value:unknown,included:unknown){const r=resource(value);insist(typeof included==='boolean','Invalid inclusion flag');const serialized=JSON.stringify(r);
    if(included){insist(this.item(r).available,'Resource not available');this.db.prepare('INSERT OR IGNORE INTO content_memberships VALUES(?,?)').run(cid,serialized);}
    else this.db.prepare('DELETE FROM content_memberships WHERE collection_id=? AND resource=?').run(cid,serialized);
  }
  setCollectionItem(v:unknown,value:unknown,included:unknown){this.set(this.row(v).id,value,included);}
  setFavorite(value:unknown,included:unknown){this.set(favorites,value,included);}
}
