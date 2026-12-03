---
id: FEAT-LEARNING
title: Learning experience
type: feature
status: draft
tags: [reader, tutoring, practice, progression]
related_to: [FEAT-COURSE-FORMAT]
---

# Learning experience

## Reader and library

Courses form an ordered curriculum of modules and lessons. The reader prioritizes clear, concise explanations, diagrams, accessible interactive blocks and search. Tutor output that teaches durable concepts should become structured lesson content, not remain trapped in a chat. Existing lessons can receive explicit, versioned additions or corrections.

## Tutor and practice

The AI can propose a curriculum, explain a concept, generate validated blocks, offer graduated hints and suggest review. It should guide rather than simply solve exercises. The educational IDE and terminal expose execution, errors, tests and relevant conceptual explanations. Git is learned through progressively introduced real workflows; publishing to GitHub is optional.

## Progression

Track individual skills (languages, tools and concepts) and professional classes (e.g. Developer, Architect, Tester). XP and mastery are distinct: mastery is estimated from quiz attempts, executable tests and independent problem-solving, including the extent of assistance. Reading alone does not establish mastery. Show evidence and uncertainty rather than inventing precise competence scores.

## Official knowledge and community progression

The curated Praxis Knowledge Base provides versioned glossary definitions, standardized questions and skill/class identifiers. Official content remains distinct from AI-generated explanations and personal annotations, and is usable offline after distribution. Personal progression is separate from future ranked progression based on comparable official assessments and server-authoritative scoring. Community participation is optional. See [ADR-005](../decisions/ADR-005-local-first-cloud-optional-persistence.md) for data ownership and distribution policy.

## First slice

Offline reader, simple feedback and persisted quiz attempts. No AI, advanced progression, terminal or Git dependency is required to prove the core model.
