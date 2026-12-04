import type { DatabaseSync } from 'node:sqlite';
import type { SearchLocator,SearchHit,SearchResult,ConceptInput } from '../../shared/content.ts';
import { LearningService,tx } from '../learning/service.ts';
import type { Manifest } from '../learning/schema.ts';
import { CourseZip } from '../learning/zip.ts';
import { readLesson } from '../learning/schema.ts';
import { insist,obj,text,lang,pagination,normalized } from './validation.ts';

export class SearchService{
  constructor(private readonly db:DatabaseSync,private readonly learning:LearningService){}
  private clear(scope:string){this.db.prepare('DELETE FROM content_fts WHERE rowid IN (SELECT rowid FROM content_search_docs WHERE scope=?)').run(scope);this.db.prepare('DELETE FROM content_search_docs WHERE scope=?').run(scope);this.db.prepare('DELETE FROM content_exact WHERE scope=?').run(scope);}
  // Statements live for this index scope only: same rows, same SAVEPOINT,
  // no cache across scopes, worker retirement or database connections.
  private scopeWriter(scope:string){
    const doc=this.db.prepare('INSERT INTO content_search_docs(scope,locator) VALUES(?,?)');
    const fts=this.db.prepare('INSERT INTO content_fts(rowid,scope,locator,language,title,identifiers,body) VALUES(?,?,?,?,?,?,?)');
    const exact=this.db.prepare('INSERT OR IGNORE INTO content_exact VALUES(?,?,?)');
    return (locator:SearchLocator,language:string,title:string,identifiers:string[],body:string,terms:string[])=>{
      const loc=JSON.stringify(locator),rowid=doc.run(scope,loc).lastInsertRowid;
      fts.run(rowid,scope,loc,language,title,identifiers.join(' '),body);
      for(const term of new Set(terms.map(normalized).filter(Boolean)))exact.run(term,loc,scope);
    };
  }
  private index(scope:string,check:()=>void){
    this.db.exec('SAVEPOINT content_scope');
    try{
      this.clear(scope);
      const add=this.scopeWriter(scope);
      const sep=scope.indexOf(':'),kind=scope.slice(0,sep),cid=scope.slice(sep+1);
      if(kind==='concept'){
        const row=this.db.prepare('SELECT payload FROM kb_concepts WHERE id=?').get(cid);
        if(row){const c=JSON.parse(String(row.payload)) as ConceptInput;add({kind:'concept',conceptId:cid},c.language,c.label,[cid,...c.aliases],c.definition+'\n'+c.explanation,[cid,c.label,...c.aliases]);}
      }else if(kind==='course'){
        const installed=this.db.prepare('SELECT active_revision FROM learning_courses WHERE id=?').get(cid);
        if(installed){
          const revisionId=String(installed.active_revision),r=this.learning.revision(cid,revisionId),m=JSON.parse(r.manifest) as Manifest;
          const archive=this.learning.verifiedArchive(cid,revisionId,check),zip=new CourseZip(archive.path);
          try{
            add({kind:'course',courseId:cid,revisionId},m.language,m.title,[cid,revisionId],m.summary,[cid,m.title]);
            for(const module of m.modules)for(const entry of module.lessons){
              check();const l=readLesson(zip,entry),base={kind:'lesson' as const,courseId:cid,revisionId,lessonId:l.id};
              add({...base,blockId:null},m.language,l.title,[l.id],module.title+' '+l.objectives.map(o=>o.text).join(' '),[l.id,l.title]);
              for(const block of l.blocks){
                check();if(block.type==='quiz')continue;
                const body=block.type==='code'?block.code:block.type==='diagram'?block.description+' '+block.nodes.map(n=>n.label).join(' ')+' '+block.edges.map(e=>e.label??'').join(' '):block.type==='explorer'?block.definition.title+' '+block.definition.description+' '+block.definition.config.type:block.text;
                const technical=block.type==='code'?(body.match(/[A-Za-z_$][\w$]*(?:(?:\.|::)[A-Za-z_$][\w$]*)+/g)??[]).slice(0,256):[];
                add({...base,blockId:block.id},m.language,block.type==='heading'?block.text:block.type==='explorer'?block.definition.title:l.title,[block.id,...technical],body,[block.id,...technical,...(block.type==='heading'?[block.text]:[])]);
              }
            }
          }finally{zip.close();}
        }
      }else throw Error('Invalid index scope');
      this.db.prepare('DELETE FROM content_index_pending WHERE scope=?').run(scope);
      this.db.exec('RELEASE content_scope');
    }catch(error){this.db.exec('ROLLBACK TO content_scope; RELEASE content_scope');throw error;}
  }
  refresh(scope:string,check:()=>void=()=>{}):string|null{
    if(!this.db.prepare('SELECT 1 FROM content_index_pending WHERE scope=?').get(scope))return null;
    try{this.index(scope,check);return null;}
    catch(e){if(String(e).includes('cancelled'))throw e;const message=String(e);this.db.prepare('UPDATE content_index_pending SET error=? WHERE scope=?').run(message.slice(0,2000),scope);return message;}
  }
  flush(limit=4,check:()=>void=()=>{}){
    const errors:string[]=[];let indexed=0;
    for(const row of this.db.prepare('SELECT scope FROM content_index_pending WHERE error IS NULL ORDER BY scope LIMIT ?').all(limit)){
      check();const scope=String(row.scope),error=this.refresh(scope,check);if(error)errors.push(scope+': '+error);else indexed++;
    }
    return {indexed,errors};
  }
  rebuild(check:()=>void=()=>{}){
    // Mark all authoritative scopes pending before clearing, never advertise stale rows.
    tx(this.db,()=>{
      this.db.exec("INSERT OR IGNORE INTO content_index_pending(scope) SELECT 'course:'||id FROM learning_courses; INSERT OR IGNORE INTO content_index_pending(scope) SELECT 'concept:'||id FROM kb_concepts; UPDATE content_index_pending SET error=NULL; DELETE FROM content_fts; DELETE FROM content_search_docs; DELETE FROM content_exact;");
    });
    let indexed=0;const errors:string[]=[];let last='';
    while(true){
      check();const rows=this.db.prepare('SELECT scope FROM content_index_pending WHERE scope>? ORDER BY scope LIMIT 32').all(last);if(!rows.length)break;
      tx(this.db,()=>{for(const row of rows){check();last=String(row.scope);const error=this.refresh(last,check);if(error){if(errors.length<100)errors.push(last+': '+error);}else indexed++;}});
    }
    return {indexed,errors:errors.slice(0,100)};
  }
  search(input:unknown):SearchResult{
    const a=obj(input,['query'],['kind','language','offset','limit']),q=text(a.query,256,true).trim(),[offset,limit]=pagination(a.offset,a.limit);
    insist(a.kind===undefined||a.kind==='course'||a.kind==='lesson'||a.kind==='concept','Invalid search kind');const language=a.language===undefined?null:lang(a.language);
    const complete=()=>!this.db.prepare('SELECT 1 FROM content_index_pending LIMIT 1').get();
    if(!q)return {items:[],nextOffset:null,complete:complete()};
    // At most four dirty scopes per interactive query. Explicit rebuild handles large migrations.
    this.flush(4);
    const exact=normalized(q),terms=q.match(/[\p{L}\p{N}_]+/gu)?.slice(0,12)??[];
    const match=terms.map(t=>'"'+t.replaceAll('"','""')+'"').join(' AND ');
    const filters="NOT EXISTS(SELECT 1 FROM content_index_pending p WHERE p.scope=f.scope) AND (? IS NULL OR json_extract(f.locator,'$.kind')=?) AND (? IS NULL OR f.language=?)";
    const kind=a.kind===undefined?null:String(a.kind);
    const args=[kind,kind,language,language];
    const rows=this.db.prepare(`
      WITH exact AS (SELECT f.locator,f.title,f.language,substr(f.body,1,240) AS snippet,1 AS exact,0.0 AS rank FROM content_exact e JOIN content_search_docs d ON d.locator=e.locator JOIN content_fts f ON f.rowid=d.rowid WHERE e.term=? AND ${filters}),
      matched AS (SELECT f.locator,f.title,f.language,snippet(content_fts,5,'','',' … ',24) AS snippet,0 AS exact,bm25(content_fts,0,0,0,5,3,1) AS rank FROM content_fts f WHERE content_fts MATCH ? AND ${filters} AND NOT EXISTS(SELECT 1 FROM content_exact e WHERE e.term=? AND e.locator=f.locator))
      SELECT * FROM (SELECT * FROM exact UNION ALL SELECT * FROM matched) ORDER BY exact DESC,rank,locator LIMIT ? OFFSET ?
    `).all(exact,...args,match||'"__praxis_no_tokens__"',...args,exact,limit+1,offset);
    const availability=new Map<string,boolean>();
    const items:SearchHit[]=rows.slice(0,limit).map(r=>{
      const locator=JSON.parse(String(r.locator)) as SearchLocator;let available=true;
      if(locator.kind!=='concept'){const key=locator.courseId+'@'+locator.revisionId;if(!availability.has(key)){try{availability.set(key,this.learning.available(this.learning.revision(locator.courseId,locator.revisionId)));}catch{availability.set(key,false);}}available=availability.get(key)!;}
      return {locator,title:String(r.title),snippet:String(r.snippet??''),language:String(r.language),exact:!!r.exact,available};
    });
    return {items,nextOffset:rows.length>limit?offset+limit:null,complete:complete()};
  }
}
