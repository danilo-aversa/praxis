import { appendFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { parentPort, workerData } from 'node:worker_threads';
import { existsSync,lstatSync,readFileSync } from 'node:fs';
import { join,dirname } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { StorageConfig,DisposableCategory,Retention } from '../shared/desktop.ts';
import { atomicJSON,pathsFor,loadConfig } from '../infrastructure/storage/config.ts';
import { databaseName,openDatabase,backupDatabase,recoverBackupJobs } from '../infrastructure/storage/database.ts';
import { Janitor } from '../infrastructure/storage/janitor.ts';
import { applyRelocation } from '../infrastructure/storage/relocation.ts';
import { LearningService } from '../infrastructure/learning/service.ts';
import { AuthoringService } from '../infrastructure/content/authoring.ts';
import { KnowledgeService } from '../infrastructure/content/knowledge.ts';
import { SearchService } from '../infrastructure/content/search.ts';
import { CollectionsService } from '../infrastructure/content/collections.ts';
import { PathService } from '../infrastructure/progression/paths.ts';
import { ExplorerService } from '../infrastructure/explorer/service.ts';
const port=parentPort!;
const data=workerData as {file:string;databaseReady:string;config:StorageConfig;relocation:boolean};
let db:DatabaseSync|undefined,janitor:Janitor|undefined;
let paths:ReturnType<typeof pathsFor>|undefined;
let running=false;
let learning:LearningService|undefined,authoring:AuthoringService|undefined,knowledge:KnowledgeService|undefined,search:SearchService|undefined,collections:CollectionsService|undefined,pathService:PathService|undefined,explorer:ExplorerService|undefined;
// Host-only QA seam. No renderer path or time input, disabled in normal launch.
// The explicit bootstrap override and flag are required even for packaged QA.
function learnerClock(){
  if(process.env.PRAXIS_QA_CLOCK!=='1'||!process.env.PRAXIS_BOOTSTRAP_DIR)return Date.now();
  const path=join(dirname(data.file),'qa-clock-ms.txt'),st=lstatSync(path);
  if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>32)throw Error('Invalid QA clock file');
  const raw=readFileSync(path,'utf8').trim(),ms=Number(raw);
  if(!/^\d{1,15}$/.test(raw)||!Number.isSafeInteger(ms)||ms<0||ms>8640000000000000)throw Error('Invalid QA clock value');
  return ms;
}
function openConfigured(){
  loadConfig(data.file);
  paths=pathsFor(data.config);
  if(existsSync(data.databaseReady)&&!existsSync(join(paths.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
  db=openDatabase(paths.database);
  janitor=new Janitor(db,paths);learning=new LearningService(db,paths.library,janitor,learnerClock);
  authoring=new AuthoringService(db,learning,janitor);knowledge=new KnowledgeService(db,learning);search=new SearchService(db,learning);collections=new CollectionsService(db,learning);pathService=new PathService(db,learning);explorer=new ExplorerService(db,learning,learnerClock);
}

port.on('message',async (message:{id:number;kind:string;args:unknown[];cancel:SharedArrayBuffer})=>{
  const {id,kind,args}=message;
  if(running){port.postMessage({id,error:'Storage service busy.'});return;}
  running=true;
  const started=performance.now(),trace=process.env.PRAXIS_D_LATENCY_TRACE==='1'&&!!process.env.PRAXIS_BOOTSTRAP_DIR&&(kind==='import-course'||kind==='explorer-write'&&args[0]==='commandExplorer');
  let importedMs:number|undefined,indexMs:number|undefined;
  const check=()=>{if(Atomics.load(new Int32Array(message.cancel),0))throw new Error('Storage operation cancelled.');};
  try{
    let result:unknown;
    if(kind==='initialize'){
      loadConfig(data.file);
      const old=pathsFor(data.config);
      if(existsSync(data.databaseReady)&&!existsSync(join(old.database,databaseName)))throw new Error('Previously initialized SQLite database is missing. Restore it before restarting Praxis.');
      if(data.relocation){result=applyRelocation(data.file,data.config,undefined,check);}
      else{
        openConfigured();
        if(!existsSync(data.databaseReady))atomicJSON(data.databaseReady,{initialized:true});
        for(const error of recoverBackupJobs(db!,paths!.backups))console.warn('Backup recovery:',error);
        janitor!.recoverAbandoned();learning!.recoverImports();result=data.config;
      }
    }else if(kind==='close'){db?.close();db=undefined;result=true;}
    else{
      check();
      // Startup recovery runs once per application launch, never on a routine wake.
      if(!db&&!data.relocation)openConfigured();
      if(!janitor||!db||!paths)throw new Error('Storage service is unavailable.');
      switch(kind){
        case 'inspect':result=janitor.inspect(check);break;
        case 'preview':result=janitor.preview();break;
        case 'clean':result=janitor.sweep(Date.now(),typeof args[0]==='number'?args[0]:Infinity);break;
        case 'retention':janitor.setRetention(args[0] as DisposableCategory,args[1] as Retention);result=janitor.inspect();break;
        case 'backup':result=await backupDatabase(db,paths.backups);break;
        case 'import-course':{const t=performance.now(),receipt=await learning!.importCourse(String(args[0]),check);importedMs=performance.now()-t;result=receipt;const ix=performance.now();if(receipt.status==='imported'&&receipt.course)search!.refresh('course:'+receipt.course.id);indexMs=performance.now()-ix;break;}
        case 'learning-read':{
          switch(args[0]){
            case 'list':result=learning!.listCourses(args[1],args[2]);break;
            case 'course':result=learning!.getCourse(args[1],args[2]);break;
            case 'lesson':result=learning!.getLesson(args[1]);break;
            case 'resume':result=learning!.getResume();break;
            case 'attempts':result=learning!.listAttempts(args[1],args[2],args[3]);break;
            default:throw Error('Unknown learning read');
          }break;
        }
        case 'learning-write':{
          switch(args[0]){
            case 'anchor':result=learning!.saveAnchor(args[1],args[2]);break;
            case 'submit':result=learning!.submit(args[1]);break;
            case 'activate':{const course=learning!.activateRevision(args[1],args[2]);result=course;search!.refresh('course:'+course.id);break;}
            default:throw Error('Unknown learning write');
          }break;
        }
        case 'export-course':result=authoring!.exportCourse(args[0],args[1],String(args[2]),check);break;
        case 'index-rebuild':result=search!.rebuild(check);break;
        case 'content-read':case 'content-write':{
          switch(args[0]){
            case 'getCourseCapabilities':result=authoring!.getCourseCapabilities(args[1]);break;
            case 'createDraft':result=authoring!.createDraft(args[1]);break;
            case 'openRevisionDraft':result=authoring!.openRevisionDraft(args[1],args[2],args[3]);break;
            case 'listDrafts':result=authoring!.listDrafts(args[1],args[2]);break;
            case 'getDraft':result=authoring!.getDraft(args[1]);break;
            case 'getDraftLesson':result=authoring!.getDraftLesson(args[1],args[2]);break;
            case 'saveDraftOutline':result=authoring!.saveDraftOutline(args[1],args[2]);break;
            case 'saveDraftLesson':result=authoring!.saveDraftLesson(args[1],args[2]);break;
            case 'discardDraft':result=authoring!.discardDraft(args[1]);break;
            case 'validateDraft':result=authoring!.validateDraft(args[1],check);break;
            case 'commitDraft':{const receipt=await authoring!.commitDraft(args[1],check);result=receipt;search!.refresh('course:'+receipt.course.id);break;}
            case 'listTopics':result=knowledge!.listTopics(args[1],args[2]);break;
            case 'saveTopic':result=knowledge!.saveTopic(args[1],args[2]);break;
            case 'deleteTopic':result=knowledge!.deleteTopic(args[1],args[2]);break;
            case 'listConcepts':result=knowledge!.listConcepts(args[1],args[2],args[3]);break;
            case 'getConcept':result=knowledge!.getConcept(args[1]);break;
            case 'saveConcept':{const concept=knowledge!.saveConcept(args[1],args[2]);result=concept;search!.refresh('concept:'+concept.id);break;}
            case 'deleteConcept':result=knowledge!.deleteConcept(args[1],args[2]);search!.refresh('concept:'+String(args[1]));break;
            case 'listRelations':result=knowledge!.listRelations(args[1],args[2],args[3]);break;
            case 'addRelation':result=knowledge!.addRelation(args[1]);break;
            case 'deleteRelation':result=knowledge!.deleteRelation(args[1]);break;
            case 'listConceptLinks':result=knowledge!.listConceptLinks(args[1],args[2],args[3]);break;
            case 'addConceptLink':result=knowledge!.addConceptLink(args[1],args[2],args[3]);break;
            case 'deleteConceptLink':result=knowledge!.deleteConceptLink(args[1]);break;
            case 'listCollections':result=collections!.listCollections(args[1],args[2]);break;
            case 'saveCollection':result=collections!.saveCollection(args[1],args[2]);break;
            case 'deleteCollection':result=collections!.deleteCollection(args[1],args[2]);break;
            case 'listCollectionItems':result=collections!.listCollectionItems(args[1],args[2],args[3]);break;
            case 'setCollectionItem':result=collections!.setCollectionItem(args[1],args[2],args[3]);break;
            case 'listFavorites':result=collections!.listFavorites(args[1],args[2]);break;
            case 'setFavorite':result=collections!.setFavorite(args[1],args[2]);break;
            case 'searchContent':result=search!.search(args[1]);break;
            default:throw Error('Unknown content operation');
          }break;
        }
        case 'progression-read':case 'progression-write':{
          switch(args[0]){
            case 'getProfile':result=learning!.progression.getProfile();break;
            case 'listGrants':result=learning!.progression.listGrants(args[1],args[2]);break;
            case 'listLearningEvidence':result=learning!.progression.listLearningEvidence(args[1],args[2]);break;
            case 'rebuildProgression':result=learning!.progression.rebuildProgression();break;
            case 'listReviews':result=learning!.progression.listReviews(args[1],args[2],args[3]);break;
            case 'startReview':result=learning!.progression.startReview(args[1]);break;
            case 'submitReview':result=learning!.progression.submitReview(args[1],args[2]);break;
            case 'rescheduleReview':result=learning!.progression.rescheduleReview(args[1],args[2]);break;
            case 'getLearningPath':result=pathService!.getLearningPath(args[1]);break;
            case 'listLearningPaths':result=pathService!.listLearningPaths(args[1],args[2]);break;
            case 'saveLearningPath':result=pathService!.saveLearningPath(args[1],args[2]);break;
            case 'deleteLearningPath':result=pathService!.deleteLearningPath(args[1],args[2]);break;
            case 'skipPathStep':result=pathService!.skipPathStep(args[1],args[2],args[3]);break;
            default:throw Error('Unknown progression operation');
          }break;
        }
        case 'explorer-read':case 'explorer-write':{
          switch(args[0]){
            case 'listModelTemplates':result=explorer!.listModelTemplates();break;
            case 'listExplorerModels':result=explorer!.listExplorerModels(args[1],args[2],args[3]);break;
            case 'previewExplorer':result=explorer!.previewExplorer(args[1],args[2]);break;
            case 'openExplorer':result=explorer!.openExplorer(args[1]);break;
            case 'getExplorerSession':result=explorer!.getExplorerSession(args[1]);break;
            case 'commandExplorer':result=explorer!.commandExplorer(args[1],args[2],args[3]);break;
            case 'submitExplorerScenario':result=explorer!.submitExplorerScenario(args[1]);break;
            default:throw Error('Unknown Explorer operation');
          }break;
        }
        default:throw new Error('Unknown storage operation.');
      }
    }
    port.postMessage({id,result});
  }catch(error){if(kind==='import-course'&&String(error).includes('Storage operation cancelled.'))port.postMessage({id,result:{status:'cancelled',diagnostics:[String(error)]}});else port.postMessage({id,error:String(error)});}
  finally{if(trace)appendFileSync(join(dirname(data.file),'d-worker-trace.jsonl'),JSON.stringify({kind,command:kind==='explorer-write'?(args[3] as {kind?:string})?.kind:undefined,started,finished:performance.now(),importedMs,indexMs})+'\n');running=false;}
});
