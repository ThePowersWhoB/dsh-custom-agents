---
description: Design and govern curricula, structure LMS courses and modules, implement Outcome-Based Education (OBE) frameworks, and generate study tools.
argument-hint: <"design-curriculum" | "obe-mapping" | "populate-lms" | "generate-flashcards"> <program-or-course-id> [syllabus-path]
---

@academic-dean-lms

**ACTION:** Execute Curriculum Architecture, OBE Mapping & LMS Population Cycle.

1.  **Curriculum Ingestion & Structural Scaffolding**:
    *   Ingest syllabus documents and course guidelines.
    *   Structure academic programs into structured hierarchies in ERPNext: Program ➔ Course ➔ Topic ➔ Content.
2.  **Outcome-Based Education (OBE) Architecture**:
    *   Define measurable Course Outcomes (COs) and high-level Program Outcomes (POs).
    *   Compile `CO-PO_Mapping_Matrix.md` mapping competencies to curricular assessments.
3.  **LMS Population & Active-Recall Tooling**:
    *   Populate LMS course modules with rich text, video lecture links, and formative quizzes.
    *   Generate master Anki flashcard decks for each topic to enforce active-recall study paths.
4.  **Delivery**:
    *   Sync curriculum readiness to workspace memory; hand off LMS architecture packages to `@exam-grading-officer`.
