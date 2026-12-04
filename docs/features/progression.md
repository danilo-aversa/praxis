---
id: PD-06
title: Progression and professional classes
status: accepted
related_to: [PD-01, PD-02, PD-03, PD-04, PD-05, ADR-005, ADR-007]
---

# PD-06 — Progression and professional classes

Accepted by the maintainer, 2026-12-03. PD-01–05 are accepted functional prerequisites. Gamification is central to motivation and learning but Praxis remains a professional/scientific application, not a fictional game. Numerical reward and level examples are initial balancing proposals, not measured learning outcomes or final catalog data. Implementation remains gated by the integrated blueprint.

## Purpose and independent dimensions

- Profile XP and Level: accumulated qualifying experience across the application, not a professional qualification.
- Skill XP and Level: accumulated experience allocated to a specific demonstrable capability. Show alongside mastery, not as its substitute.
- Class Level: experience projection over the class's relevant skills, with a separate competency coverage view. Classes are non-exclusive professional profiles; no class selection prerequisite.
- Mastery: evidence-based objective/skill status (knowledge, application, retention), separate from XP. Evidence remains historical; confidence and review recommendations may change.
- Lesson completion and Full Completion: PD-04's deterministic task and assessment predicates, independent of XP.
- Achievements and medals: recognition of meaningful criteria, not spending currency or mandatory advancement. Hidden achievements do not block ordinary or Full Completion under the current Direction default. No compulsory narrative, artificial scarcity, punitive streak loss, or pay-to-progress.

## Registry and learner records

| Record | Purpose |
| --- | --- |
| SkillDefinition | Scoped stable ID/revision, name/description, kind (technology, tool, transversal), objectives, concept links, optional prerequisite/recommended skill links, assessment references, scope/version, provenance/license and status. |
| ClassDefinition | Scoped stable ID/revision, professional role description, relevant skill memberships, relevance weights, required/core vs complementary designation and objective coverage criteria. |
| RewardPolicy | Versioned accepted event categories, base units, difficulty bands, allocation validation, repeat eligibility, level curve and bounded review rewards. |
| ProgressEvent | Stable qualifying learner action/outcome ID, source identity/revision, attempt/evidence reference, timestamp, origin, policy version and context. |
| XPGrant | Immutable source-event/reward-slot key, integer nonnegative XP, reason, skill allocations and policy version; correction through explicit auditable adjustment. |
| AchievementDefinition | Scoped ID/revision, category and optional tier, deterministic typed condition, relevant scope, repeatability, visibility and title/description/icon reference. |
| AchievementUnlock | Learner, achievement identity/revision, qualifying event(s), unlocked time and display metadata. |
| ProgressProjection | Derived profile/skill/class XP and levels, objective status, class coverage, achievements and review suggestions; rebuildable from durable records and versioned registries. |
| LearningPath | Optional goal-directed plan referencing existing objectives/resources, order, priorities and milestone predicates; not a new content copy. |

Official skill/class registries follow PD-02 snapshots, stable identities, localization, provenance and curated changes. Allow user-defined personal skills/classes and paths with separate namespaces, marked personal; they cannot overwrite official records or count toward future official ranked results. A skill may link many concepts; a concept may support many skills. Distinguish general capability from technology-specific realization (e.g. debugging vs TypeScript debugging). Avoid duplicating skill IDs just to represent course chapters, synonyms or versions with compatible meaning. Prefer direct objective membership and simple typed links over mandatory nested skill trees. If an aggregate skill is introduced, do not count both aggregate and constituent XP in the same class projection. Prerequisites recommend a path; they never lock browsing or independent assessment.

Initial class candidates: Developer, Architect, Tester, Data Engineer, Systems Engineer, Security Engineer, DevOps Engineer and AI Engineer. Exact names, role boundaries, skill membership and weights remain to review when authoring the registry; do not imply these exhaust professional careers.

## XP and event accounting

Praxis computes rewards from actual qualifying local events, not from author/AI-written profile updates. Authors may propose validated difficulty/category/skill links but cannot set arbitrary XP or create reward-generating loops. A central versioned policy assigns values. Examples for balancing (not approved constants):
- first successful Core Task: 20 XP;
- first successful Advanced Task: 30 XP;
- first passing Final Assessment: 100 XP;
- first Full Completion: 50 XP only where additional optional objectives exist;
- qualifying due review: 10 XP, once per eligible review cycle/objective group;
- meaningful standalone practice/lab: 20–100 XP according to policy difficulty/coverage, not also a duplicate task grant for the same qualifying activity.

Difficulty bands may be simple fixed multipliers initially (e.g. 1/1.5/2, integer rounding defined); validated scope and challenge quality matter more than duration. Reward budget and eligibility must be bounded by policy, including user-generated material. Do not award XP for reading time, arbitrary clicks, opening files, generating courses, failing repeatedly, requesting hints, or repeatedly submitting an already credited result. Failures still yield feedback and review suggestions. A lesson milestone bonus is explicitly separate from an activity grant, not an accidental duplicate. If an activity is both a lab and a task, use a single primary reward slot for the underlying outcome. Compatible revisions retain reward eligibility history; a cosmetic revision or duplicated/forked content is not a new repeatable award. New materially distinct qualifying objectives may earn credit. Local personal XP is motivational and editable indirectly through local files; no claim of cheat-proof or external certification.

A grant contributes its full integer amount exactly once to Profile XP. Allocate some or all of that amount across explicitly relevant skills; allocated sum <= grant, no duplicated full grant for each tag. Use validated weights, deterministic integer remainder handling and explicit unallocated remainder for general achievements/engagement where no skill attribution is justified. Example: 100 XP for an assessment, 70 TypeScript + 30 Debugging, Profile +100 (not +200). Evidence may inform multiple objectives independently of XP allocation. A class references skill XP via a projection, never creates a new XP grant. Grant, completion/evidence links and unlocks finalize transactionally and idempotently; replay/recovery rebuilds derived state without creating rewards. Do not introduce spendable currency, loot boxes or purchases.

## Levels (proposed initial balancing)

Use a simple transparent monotonic curve for Profile and Skill XP: level L >= 1 starts at T(L) = 50 * L * (L - 1) cumulative XP. Thus L1=0, L2=100, L3=300, L5=1,000, L10=4,500, L20=19,000. Next-level requirement increases by 100*L. No arbitrary maximum initially; validate safe integer arithmetic and bounded grants. Progress to next level uses (XP - T(L))/(T(L+1)-T(L)); show exact remaining XP. This is a motivational design proposal, not calibrated evidence of proficiency. Simulate typical courses, review cycles, beginner and experienced paths before fixing constants; use versioned policy and explicit migrations, not silent recalculation of historical grants.

Class XP is a derived normalized weighted average of relevant skill XP, including zero for skills with no XP, not a sum that rewards classes for having more skills. Candidate formula: C = floor(sum(w_i * S_i)/sum(w_i)), w_i > 0, with the same level curve as a first candidate. Use flat, non-duplicated skill memberships; weights express relevance, not a hidden skill mastery verdict. Example Developer weights TypeScript 40%, Debugging 30%, Git 30%; XP 900, 600, 300 yields C=630, Class Level 4 (threshold 600). A shared skill contributes to multiple class projections without multiplying Profile XP. Display class membership and weights in a detail view. Core skill coverage is distinct: strong XP in one skill cannot claim competence across a role. No XP subtraction for inactivity or failed attempts. Registry composition changes can change a current class projection; show registry revision, preserve historical milestones and explain the change; no fake guarantee of monotonic level across incompatible registry definitions. Level balance/curve and class aggregation are open for review and qualification.

## Mastery and competency coverage

Use PD-05 evidence: knowledge, application, delayed retention; track relevance, coverage, independence, difficulty, recency and uncertainty. At objective level proposed states Unverified (no qualifying evidence), Developing (partial/assisted or insufficient coverage), Demonstrated (relevant qualifying success), Consolidated (diverse success including later retrieval appropriate to objective). Review Recommended is an overlay, not a failure or deletion of history. Define objective-specific required evidence dimensions and thresholds; a theoretical concept need not have executable code, a practical objective cannot be certified from recall alone. Do not treat all assisted work as invalid; match declared evidence conditions to objectives. No unsupported general mastery percentages, AI opinion alone or XP-to-mastery conversion.

Skill view shows objectives, coverage, observed strengths/gaps, evidence links and review needs; a coverage ratio may count explicitly defined demonstrated/consolidated objectives with denominator and context, not a probability of mastery. Class view shows coverage of required vs complementary skills and competency gaps. No automatic claim of job-readiness or professional credential. User can take standalone diagnostic/qualifying assessments without completing unrelated courses. Exact objective rubric, skill aggregation/coverage policy and evidence diversity/recency requirements must be defined with registry and assessed in PD-14; no invented universal competency threshold. Official and personal evidence origins remain distinguishable.

## Achievements and medals

Use versioned typed predicates over recorded events, not arbitrary scripts or direct AI grants. Categories may include learning milestones, consistency/retrieval, accuracy, autonomy, practical application, exploration and special challenges. Examples: first completed course, 10 due reviews successfully completed, passing a final assessment without errors, independent practical task, handling defined edge cases. Achievement visibility can be public within the local profile, hidden until unlocked, or optional display by user; no public sharing by default. Hidden conditions are UX concealment, not security. Time-related criteria only when educationally meaningful and optional, with declared timing and accommodations. No hidden or timed criterion blocks ordinary/full completion. One-time recognitions unlock once per identity/defined scope; repeatable milestones use explicit distinct thresholds and stable keys. Medal tiers (e.g. Bronze, Silver, Gold, Platinum) may reflect declared criteria or Full Completion recognition, not random rarity or unverified professional rank. Do not tie mastery to medals or require every lesson to have arbitrary achievement counts. Prefer achievements without extra XP initially; where a reward is attached use an explicit bounded slot under RewardPolicy. Unlocks persist across restart and compatible content edits; retired definitions remain historically visible. Notifications should be restrained and optional, never interrupting assessment.

## Learning paths, recommendations and profile

Optional paths can be authored by user, curated or proposed by AI. References span courses, concepts, assessments, tasks, labs and projects. Plan completion is based on explicit milestone predicates, distinct from skill mastery; allow reorder, skip optional resources and revise goals. Mark unavailable resources and unverified prerequisites; do not invent completion. Suggest actions from selected goals, evidence gaps, due reviews, and available activities; deterministic suggestions work offline. No pressure mechanics or obligatory daily targets. Profile displays overall level/XP, class and skill levels alongside competency evidence, completed lessons/courses, Full Completions, achievements and review queue. Show drill-down to underlying evidence/grants and distinguish personal from official definitions. No need to show all stats continuously in Reader; Results presents relevant gains and next actions. CHAT 02 owns actual professional/scientific visual treatment.

## Persistence and ranked boundary

Local SQLite authoritative for attempts, evidence, XP grants, unlocks and path progress; registry snapshots versioned; derived caches rebuildable. Preserve private progress through content removal/update and backup per ADR-005/PD-11/13. Respect explicit deletion and correction; do not recreate deleted private data on import. Optional future Ranked Progress is separate, opt-in and server-authoritative using comparable official assessment definitions/scoring versions. Personal XP, local achievement, custom classes and editable imports cannot be uploaded as trustworthy scores. No account, server, Supabase or leaderboard implementation authorized by this chapter. Evaluate privacy, fair comparability, abuse and costs before ranked release.

## Acceptance examples

- One 100-XP grant with 70/30 skill split increases Profile XP exactly 100; two classes may reference the skills without additional grant. Retry/replay/restart produces no duplicate XP/unlock.
- A learner earns XP from practice yet has insufficient independent/application evidence; profile displays the distinction. An experienced learner demonstrates competence through a direct assessment without compulsory course completion.
- Calculate levels at 0, 99, 100, 299, 300, 599, 600 XP; exact thresholds, remaining XP, no overflow. A class with unverified zero-XP core skills includes them in its weighted denominator; class catalog changes are explicit.
- A failed final assessment blocks completion but does not subtract XP or erase old evidence. Advanced Tasks can later reach Full Completion; hidden achievement remains optional.
- A review earns bounded reward only when eligible; repeated same attempt or idle time cannot farm XP. A changed content title/compatible revision does not reset reward eligibility.
- An achievement requires an actual qualifying event, unlocks once, survives restart, and never modifies mastery itself. Imported or AI-authored rules cannot execute arbitrary logic or grant profile XP directly.
- Local profiles, paths, progress and deterministic recommendations work offline; official updates preserve history and personal IDs. Ranked data is isolated.
- QA tests grant accounting, idempotency, class weights and zero denominator rejection, levels, revision/correction behavior, evidence coverage, accessible feedback and privacy.

## Accepted decisions and deferred detail

The maintainer accepted the five progression dimensions, initial class model, technology/transversal skill registry, central XP policy and allocation, initial illustrative level curve and weighted class projection, evidence-based mastery, achievements/medals and optional future ranked separation. Values, exact catalog/weights, mastery rubrics, reward budgets and balancing require further qualification; final visual treatment belongs to PD-12/CHAT 02. No implementation or new specialist assignment in this turn.

## Iteration C implementation

Iteration C implements provisional v1 policy (20/30/100/50/10), safe exact level arithmetic, deterministic integer skill allocation and class normalization. Immutable grants and per-category objective claims are finalized transactionally with attempt and evidence, no author reward inputs. Local personal-demo registry maps four original algorithm objectives to Algorithms/Computational Reasoning; Git/TypeScript zero-evidence, Developer/Architect/Tester non-exclusive. Unknown assistance MCQ only observed/developing coverage, not demonstrated application or independent mastery. Typed one-time achievements, bounded grant/evidence pages, derived counters rebuildable. See [contract](iteration-c-contract.md).

## Iteration D implementation

Iteration D uses the existing objective claims and reward policy for actual qualifying scenario tasks. The typed model observation accompanies theory evidence and the existing criterion/receipt, no new reward category, direct XP writes, practical mastery, or XP from commands/preview/reset/replay. Review continues to use actual authored questions covering the objective.
