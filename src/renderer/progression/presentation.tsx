import type { Level, ProgressReceipt, XPGrant, PathResource } from '../../shared/progression.ts';
import type { SearchLocator } from '../../shared/content.ts';
import { Actions, Button, Notice, ProgressMeter } from '../ui/index.tsx';
export const number=(n:number)=>new Intl.NumberFormat('en-US').format(n);
export const utcDate=(value:string)=>{const d=new Date(value);return Number.isNaN(d.getTime())?value:d.toISOString().slice(0,16).replace('T',' ')+' UTC';};
export const rewardLabel:Record<XPGrant['kind'],string>={core:'Core Task',advanced:'Advanced Task',final:'Final Assessment',full:'Full Completion',review:'Due review'};
export const resourceLocator=(r:PathResource):SearchLocator=>r.kind==='lesson'?{...r,blockId:null}:r;
export const lessonLocator=(ref:{courseId:string;revisionId:string;lessonId:string}):SearchLocator=>({kind:'lesson',courseId:ref.courseId,revisionId:ref.revisionId,lessonId:ref.lessonId,blockId:null});
export const resourceId=(r:PathResource)=>r.kind==='concept'?r.conceptId:r.kind==='course'?r.courseId+' / '+r.revisionId:r.courseId+' / '+r.revisionId+' / '+r.lessonId;
export function LevelSummary({level,label='Experience'}:{level:Level;label?:string}){
  return <div className="px-progression-level"><dl className="px-study-metrics"><div><dt>{label} level</dt><dd>{number(level.level)}</dd></div><div><dt>{label} XP</dt><dd>{number(level.xp)}</dd></div></dl><ProgressMeter label={label+' progress toward next level'} value={level.fraction} description={number(level.remaining)+' XP to level '+number(level.level+1)+' · next threshold '+number(level.nextThreshold)+' XP'}/></div>;
}
export function ReceiptSummary({receipt,replayed,onProfile}:{receipt:ProgressReceipt;replayed:boolean;onProfile?:()=>void}){
  const xp=receipt.grants.reduce((sum,g)=>sum+g.xp,0);
  return <div className="px-study-stack" aria-label="Progression result">
    {receipt.grants.length>0?<Notice kind="success">{replayed?'Previously recorded: ':'Recorded: '}+{number(xp)} XP · Level {receipt.level.level}</Notice>:<p className="px-study-meta">No new XP grant for this result.</p>}
    {receipt.grants.length>0&&<ul className="px-result-list">{receipt.grants.map(g=><li key={g.id}><strong>{rewardLabel[g.kind]} · {number(g.xp)} XP</strong>{g.allocations.length>0&&<span className="px-study-meta">{g.allocations.map(a=>a.skillId+': '+number(a.xp)+' XP').join(' · ')}</span>}{g.unallocated>0&&<span className="px-study-meta">{number(g.unallocated)} XP not attributed to a skill</span>}</li>)}</ul>}
    {receipt.achievements.filter(a=>a.unlockedAt).map(a=><p key={a.id}><strong>{replayed?'Recorded achievement':'Achievement unlocked'}:</strong> {a.label} · {a.tier}</p>)}
    {onProfile&&<Actions><Button variant="quiet" onClick={onProfile}>View profile</Button></Actions>}
  </div>;
}
