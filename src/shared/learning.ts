import type { ModelDefinition,ScenarioDefinition,ScenarioObservation } from './explorer.ts';
import type { ProgressReceipt } from './progression.ts';
// Iteration A public contract. Study API never exposes authored keys; explicit author-owned draft API is separate.
export const blockTypes=['heading','text','code','diagram','quiz','explorer'] as const;
export type BlockType=typeof blockTypes[number];
export interface Choice { id:string; text:string }
export interface Question { id:string; prompt:string; choices:Choice[]; objectiveId:string; weight:number; critical:boolean }
export type Block=
  | {id:string;type:'heading';text:string;level:2|3}
  | {id:string;type:'text';text:string}
  | {id:string;type:'code';language:string;code:string}
  | {id:string;type:'diagram';description:string;nodes:{id:string;label:string}[];edges:{from:string;to:string;label?:string}[]}
  | {id:string;type:'quiz';question:Question}
  | {id:string;type:'explorer';definition:ModelDefinition};
export interface Objective {id:string;text:string}
export interface Activity {id:string;title:string;instructions:string;questions:Question[];passPercent:number}
export interface Task extends Activity {kind:'core'|'advanced';scenario?:ScenarioDefinition}
export interface LessonRef {courseId:string;revisionId:string;lessonId:string}
export interface Anchor extends LessonRef {blockId:string;updatedAt:string}
export interface LessonProgress {completed:boolean;fullCompletion:boolean;coreSucceeded:string[];advancedSucceeded:string[];finalPassed:boolean;finalEligible:boolean}
export interface LessonSummary {id:string;title:string;progress:LessonProgress}
export interface CourseSummary {id:string;revisionId:string;title:string;summary:string;language:string;version:number;license:string;author:string;lessonCount:number;completedCount:number;fullCompletionCount:number;available:boolean}
export interface CourseDetails extends CourseSummary {modules:{id:string;title:string;lessons:LessonSummary[]}[];revisions:{revisionId:string;version:number}[]}
export interface Lesson extends LessonRef {title:string;objectives:Objective[];blocks:Block[];tasks:Task[];finalAssessment:Activity;progress:LessonProgress;anchor:Anchor|null}
export interface Submission extends LessonRef {submissionId:string;activityId:string;answers:Record<string,string>}
export interface CriterionResult {questionId:string;objectiveId:string;selectedChoiceId:string;correct:boolean;earned:number;possible:number;critical:boolean;feedback:string;modelObservation?:ScenarioObservation}
export interface Attempt extends LessonRef {id:string;activityId:string;kind:'core'|'advanced'|'final'|'practice';submittedAt:string;passed:boolean;earned:number;possible:number;percent:number;criteria:CriterionResult[];evaluatorVersion:1;assistance:'practice'|'unverified'}
export interface Evidence {id:string;attemptId:string;questionId:string;objectiveId:string;kind:'theory';assistance:'unverified';modelObservation?:ScenarioObservation}
export interface SubmissionResult {attempt:Attempt;progress:LessonProgress;evidence:Evidence[];replayed:boolean;progression?:ProgressReceipt}
export interface ImportResult {status:'imported'|'duplicate'|'conflict'|'rejected'|'cancelled'|'update-available';course?:CourseSummary;diagnostics:string[]}
export interface Page<T> {items:T[];nextOffset:number|null}
export interface LearningAPI {
  importCourse():Promise<ImportResult>;
  listCourses(offset?:number,limit?:number):Promise<Page<CourseSummary>>;
  getCourse(courseId:string,revisionId?:string):Promise<CourseDetails>;
  getLesson(ref:LessonRef):Promise<Lesson>;
  saveAnchor(ref:LessonRef,blockId:string):Promise<Anchor>;
  getResume():Promise<Anchor|null>;
  submitActivity(input:Submission):Promise<SubmissionResult>;
  listAttempts(ref:LessonRef,offset?:number,limit?:number):Promise<Page<Attempt>>;
  activateRevision(courseId:string,revisionId:string):Promise<CourseDetails>;
}
export const learningChannels={import:'praxis:learning:import',list:'praxis:learning:list',course:'praxis:learning:course',lesson:'praxis:learning:lesson',anchor:'praxis:learning:anchor',resume:'praxis:learning:resume',submit:'praxis:learning:submit',attempts:'praxis:learning:attempts',activate:'praxis:learning:activate'} as const;
