import type { ScenarioObservation } from './explorer.ts';
import type { LessonRef,Page,Question } from './learning.ts';
export type RewardKind='core'|'advanced'|'final'|'full'|'review';
export interface Level {xp:number;level:number;threshold:number;nextThreshold:number;remaining:number;fraction:number}
export interface SkillAllocation {skillId:string;xp:number}
export interface XPGrant {id:string;slot:string;kind:RewardKind;xp:number;allocations:SkillAllocation[];unallocated:number;policyVersion:1;source:LessonRef;attemptId:string;createdAt:string}
export interface ObjectiveCoverage {id:string;label:string;status:'unverified'|'developing'|'demonstrated'|'consolidated';theoryCount:number;retentionCount:number;applicationCount:number;assistance:'unverified';reviewRecommended:boolean}
export interface SkillProgress {id:string;label:string;description:string;kind:'technology'|'tool'|'transversal';scope:'personal-demo';revision:1;level:Level;objectives:ObjectiveCoverage[];covered:number;total:number}
export interface ClassProgress {id:string;label:string;description:string;scope:'personal-demo';revision:1;level:Level;members:{skillId:string;label:string;weight:number;core:boolean;level:Level;covered:number;total:number}[];covered:number;total:number}
export interface Achievement {id:string;label:string;description:string;tier:'bronze'|'silver'|'gold';hidden:boolean;unlockedAt:string|null;sourceId:string|null}
export interface RewardPolicy {version:1;provisional:true;rewards:Record<RewardKind,number>;reviewIntervalsDays:number[];maxReviewSlots:number;registryRevision:1}
export interface Profile {level:Level;policy:RewardPolicy;skills:SkillProgress[];classes:ClassProgress[];achievements:Achievement[];dueCount:number;grantCount:number;historicalAttempts:number;historicalPending:number;deferredRewards:number;unallocated:number}
export interface ProgressReceipt {grants:XPGrant[];achievements:Achievement[];level:Level}
export interface LearningEvidence extends LessonRef {id:string;attemptId:string;objectiveId:string;questionId:string;kind:'theory'|'retention';assistance:'unverified';observedAt:string;correct:boolean;freshVariant?:boolean;modelObservation?:ScenarioObservation}
export interface ReviewItem extends LessonRef {id:string;objectiveId:string;label:string;dueAt:string;stage:number;cycle:number;available:boolean;reason:'weak'|'retention';lastResult:'correct'|'incorrect'|null}
export interface ReviewSession {id:string;item:ReviewItem;question:Question;freshVariant:boolean;assistance:'unverified';startedAt:string}
export interface ReviewResult {sessionId:string;correct:boolean;feedback:string;item:ReviewItem;evidence:LearningEvidence|null;progression:ProgressReceipt;replayed:boolean}
export type PathResource=({kind:'lesson'}&LessonRef)|{kind:'course';courseId:string;revisionId:string}|{kind:'concept';conceptId:string};
export interface PathStep {id:string;resource:PathResource;optional:boolean;prerequisites:string[]}
export interface PathInput {title:string;goal:string;steps:PathStep[]}
export interface LearningPath extends PathInput {id:string;version:number;steps:(PathStep&{label:string;available:boolean;completed:boolean;blockedBy:string[];skipped:boolean})[]}
export interface ProgressionAPI {
 getProfile():Promise<Profile>;
 listGrants(offset?:number,limit?:number):Promise<Page<XPGrant>>;
 listLearningEvidence(offset?:number,limit?:number):Promise<Page<LearningEvidence>>;
 rebuildProgression():Promise<Profile>;
 listReviews(offset?:number,limit?:number,dueOnly?:boolean):Promise<Page<ReviewItem>>;
 startReview(id:string):Promise<ReviewSession>;
 submitReview(sessionId:string,choiceId:string):Promise<ReviewResult>;
 rescheduleReview(id:string,days:number):Promise<ReviewItem>;
 getLearningPath(id:string):Promise<LearningPath>;
 listLearningPaths(offset?:number,limit?:number):Promise<Page<LearningPath>>;
 saveLearningPath(input:PathInput,existing?:{id:string;version:number}):Promise<LearningPath>;
 deleteLearningPath(id:string,version:number):Promise<void>;
 skipPathStep(pathId:string,stepId:string,skipped:boolean):Promise<LearningPath>;
}
export const progressionMethods=['getProfile','listGrants','listLearningEvidence','rebuildProgression','listReviews','startReview','submitReview','rescheduleReview','getLearningPath','listLearningPaths','saveLearningPath','deleteLearningPath','skipPathStep'] as const satisfies readonly (keyof ProgressionAPI)[];
export const progressionChannel=(method:typeof progressionMethods[number])=>'praxis:progression:'+method;
