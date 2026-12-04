import type { LessonRef,Page,SubmissionResult } from './learning.ts';
export const modelTypes=['search-comparison','stack-queue','graph-traversal'] as const;
export type ModelType=typeof modelTypes[number];
export type ModelConfig=
 | {type:'search-comparison';values:number[];target:number}
 | {type:'stack-queue';mode:'stack'|'queue';capacity:number;values:number[]}
 | {type:'graph-traversal';nodes:string[];edges:{from:string;to:string}[];start:string};
export type ModelAction={kind:'step'}|{kind:'insert';value:number}|{kind:'remove'};
export type ExplorerCommand=ModelAction|{kind:'back'}|{kind:'forward'}|{kind:'reset'}|{kind:'configure';config:ModelConfig};
export interface ModelDefinition {schemaVersion:1;title:string;description:string;config:ModelConfig}
export type ModelMetric='linear-comparisons'|'binary-comparisons'|'linear-index'|'binary-index'|'size'|'removed'|'visited-count';
export interface ScenarioDefinition {id:string;blockId:string;objectiveId:string;metric:ModelMetric;operator:'eq'|'lte'|'gte';value:number}
export interface ModelObservation {metric:ModelMetric;value:number;unit:string}
export interface SearchLane {low:number;high:number;index:number|null;visited:number[];comparisons:number;done:boolean;found:number|null}
export type ModelState=
 | {type:'search-comparison';linear:SearchLane;binary:SearchLane;done:boolean}
 | {type:'stack-queue';values:number[];removed:number|null;operations:number;message:'ready'|'inserted'|'removed'|'full'|'empty';done:false}
 | {type:'graph-traversal';queue:string[];visited:string[];current:string|null;edgeChecks:number;done:boolean};
export interface ModelFrame {state:ModelState;observations:ModelObservation[];explanation:string;step:number;canStep:boolean;canInsert:boolean;canRemove:boolean}
export type ExplorerRef={kind:'template';modelType:ModelType}|({kind:'lesson';blockId:string}&LessonRef);
export interface ModelTemplate {type:ModelType;title:string;description:string;assumptions:string;metrics:ModelMetric[];defaultDefinition:ModelDefinition}
export interface ModelCatalogItem {ref:ExplorerRef;title:string;description:string;modelType:ModelType;available:boolean;origin:'personal-demo'|'course';author:string;license:string}
export interface ExplorerSession {id:string;version:number;ref:ExplorerRef;definition:ModelDefinition;config:ModelConfig;frame:ModelFrame;cursor:number;historyLength:number;maxHistory:number;available:boolean;status:'ready'|'unavailable'|'incompatible';updatedAt:string}
export interface ExplorerScenarioSubmission {sessionId:string;version:number;submissionId:string;activityId:string;prediction:number}
export interface ScenarioObservation {modelType:ModelType;schemaVersion:1;blockId:string;scenarioId:string;metric:ModelMetric;observed:number|null;prediction:number;predicateSatisfied:boolean;sessionId:string;sessionVersion:number;steps:number;definitionDigest:string;traceDigest:string}
export interface ExplorerAPI {
 listModelTemplates():Promise<ModelTemplate[]>;
 listExplorerModels(query?:string,offset?:number,limit?:number):Promise<Page<ModelCatalogItem>>;
 previewExplorer(definition:ModelDefinition,actions?:ModelAction[]):Promise<ModelFrame>;
 openExplorer(ref:ExplorerRef):Promise<ExplorerSession>;
 getExplorerSession(id:string):Promise<ExplorerSession>;
 commandExplorer(id:string,version:number,command:ExplorerCommand):Promise<ExplorerSession>;
 submitExplorerScenario(input:ExplorerScenarioSubmission):Promise<SubmissionResult>;
}
export const explorerMethods=['listModelTemplates','listExplorerModels','previewExplorer','openExplorer','getExplorerSession','commandExplorer','submitExplorerScenario'] as const satisfies readonly (keyof ExplorerAPI)[];
export const explorerChannel=(method:typeof explorerMethods[number])=>'praxis:explorer:'+method;
