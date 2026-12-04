import type { ScenarioDefinition } from './explorer.ts';
import type { Activity,Block,CourseDetails,CourseSummary,LessonRef,Objective,Page,Question } from './learning.ts';
export interface AuthoredQuestion extends Question {correctChoiceId:string;feedback:string}
export interface AuthoredActivity extends Omit<Activity,'questions'>{questions:AuthoredQuestion[]}
export interface AuthoredTask extends AuthoredActivity {kind:'core'|'advanced';scenario?:ScenarioDefinition}
export type AuthoredBlock=Exclude<Block,{type:'quiz'}>|{id:string;type:'quiz';question:AuthoredQuestion};
export interface AuthoredLesson {id:string;title:string;objectives:Objective[];blocks:AuthoredBlock[];tasks:AuthoredTask[];finalAssessment:AuthoredActivity}
export interface CourseOutline {title:string;summary:string;language:string;author:string;license:string;modules:{id:string;title:string;lessons:{id:string;title:string}[]}[]}
export interface DraftSummary {id:string;courseId:string;baseRevisionId:string|null;title:string;version:number;hash:string;updatedAt:string}
export interface Draft extends DraftSummary {outline:CourseOutline}
export interface DraftToken {id:string;hash:string}
export interface ValidationReceipt {valid:boolean;hash:string;diagnostics:string[]}
export interface CourseCapabilities {origin:'personal'|'imported';editable:boolean;forkable:boolean;exportable:boolean;latestRevisionId:string}
export interface CommitReceipt {course:CourseDetails;draftId:string}
export interface ExportReceipt {status:'exported'|'cancelled';path?:string;sha256?:string;bytes?:number}
export interface TopicInput {label:string;description:string;parentId:string|null}
export interface ConceptInput {label:string;aliases:string[];definition:string;explanation:string;topicIds:string[];language:string}
export interface Topic extends TopicInput {id:string;version:number;updatedAt:string}
export interface Concept extends ConceptInput {id:string;version:number;updatedAt:string}
export type RelationKind='requires'|'related'|'part-of'|'specializes'|'contrasts'|'recommended-before';
export interface Relation {id:string;fromId:string;toId:string;kind:RelationKind;rationale:string;missing:boolean}
export interface ConceptLink {id:string;conceptId:string;target:LessonRef;objectiveId:string|null;missing:boolean}
export type ResourceRef={kind:'course';courseId:string;revisionId:string}|{kind:'concept';conceptId:string};
export type SearchLocator=ResourceRef|({kind:'lesson';blockId:string|null}&LessonRef);
export interface SearchQuery {query:string;kind?:'course'|'lesson'|'concept';language?:string;offset?:number;limit?:number}
export interface SearchHit {locator:SearchLocator;title:string;snippet:string;language:string;exact:boolean;available:boolean}
export interface SearchResult extends Page<SearchHit>{complete:boolean}
export interface Collection {id:string;name:string;version:number;count:number}
export interface CollectionItem {resource:ResourceRef;title:string;available:boolean}
export interface ContentAPI {
  getCourseCapabilities(courseId:string):Promise<CourseCapabilities>;
  createDraft(input:{title:string;language:string;author:string;license:string}):Promise<Draft>;
  openRevisionDraft(courseId:string,revisionId:string,fork?:boolean):Promise<Draft>;
  listDrafts(offset?:number,limit?:number):Promise<Page<DraftSummary>>;
  getDraft(id:string):Promise<Draft>;
  getDraftLesson(id:string,lessonId:string):Promise<AuthoredLesson>;
  saveDraftOutline(token:DraftToken,outline:CourseOutline):Promise<Draft>;
  saveDraftLesson(token:DraftToken,lesson:AuthoredLesson):Promise<Draft>;
  discardDraft(token:DraftToken):Promise<void>;
  validateDraft(token:DraftToken):Promise<ValidationReceipt>;
  commitDraft(token:DraftToken):Promise<CommitReceipt>;
  exportCourse(courseId:string,revisionId:string):Promise<ExportReceipt>;
  listTopics(offset?:number,limit?:number):Promise<Page<Topic>>;
  saveTopic(input:TopicInput,existing?:{id:string;version:number}):Promise<Topic>;
  deleteTopic(id:string,version:number):Promise<void>;
  listConcepts(offset?:number,limit?:number,topicId?:string):Promise<Page<Concept>>;
  getConcept(id:string):Promise<Concept>;
  saveConcept(input:ConceptInput,existing?:{id:string;version:number}):Promise<Concept>;
  deleteConcept(id:string,version:number):Promise<void>;
  listRelations(conceptId:string,offset?:number,limit?:number):Promise<Page<Relation>>;
  addRelation(input:Omit<Relation,'id'|'missing'>):Promise<Relation>;
  deleteRelation(id:string):Promise<void>;
  listConceptLinks(conceptId:string,offset?:number,limit?:number):Promise<Page<ConceptLink>>;
  addConceptLink(conceptId:string,target:LessonRef,objectiveId:string|null):Promise<ConceptLink>;
  deleteConceptLink(id:string):Promise<void>;
  searchContent(query:SearchQuery):Promise<SearchResult>;
  rebuildSearch():Promise<{indexed:number;errors:string[]}>;
  listCollections(offset?:number,limit?:number):Promise<Page<Collection>>;
  saveCollection(name:string,existing?:{id:string;version:number}):Promise<Collection>;
  deleteCollection(id:string,version:number):Promise<void>;
  listCollectionItems(id:string,offset?:number,limit?:number):Promise<Page<CollectionItem>>;
  setCollectionItem(id:string,resource:ResourceRef,included:boolean):Promise<void>;
  listFavorites(offset?:number,limit?:number):Promise<Page<CollectionItem>>;
  setFavorite(resource:ResourceRef,included:boolean):Promise<void>;
}
export const contentMethods=['getCourseCapabilities','createDraft','openRevisionDraft','listDrafts','getDraft','getDraftLesson','saveDraftOutline','saveDraftLesson','discardDraft','validateDraft','commitDraft','exportCourse','listTopics','saveTopic','deleteTopic','listConcepts','getConcept','saveConcept','deleteConcept','listRelations','addRelation','deleteRelation','listConceptLinks','addConceptLink','deleteConceptLink','searchContent','rebuildSearch','listCollections','saveCollection','deleteCollection','listCollectionItems','setCollectionItem','listFavorites','setFavorite'] as const satisfies readonly (keyof ContentAPI)[];
export const contentChannel=(method:typeof contentMethods[number])=>'praxis:content:'+method;
