# DepEd references for the Grade 11 draft catalog

The local demonstration workspace includes researched templates for Strengthened Senior High School General Mathematics. Administrators can find them under **Educational rules**, **Assessment instruments**, and **Behavioral indicators**. Open a record to see its source and the proposed evidence or task.

| Catalog                | Existing demonstration entries | New DepEd-referenced drafts | Total in a freshly seeded demo |
| ---------------------- | -----------------------------: | --------------------------: | -----------------------------: |
| Educational rules      |                              3 |                          47 |                             50 |
| Assessment instruments |                             12 |                          38 |                             50 |
| Behavioral indicators  |                              5 |                          45 |                             50 |

## Sources and scope

- DepEd Order No. 017, s. 2026 sets the Strengthened Senior High School framework. The official Grade 11 General Mathematics guide supplies the competency references for these drafts. The code `SSHS-GM-Q2-13`, for example, is an e-ISCMS identifier for competency 13 in the section labeled Quarter 2 of the guide. Those quarter labels locate entries in the guide. For scheduling, follow the school's current Budget of Work and calendar. [Strengthened Senior High School Curriculum](https://www.deped.gov.ph/wp-content/uploads/DO_s2026_017r.pdf) · [General Mathematics curriculum guide](https://www.deped.gov.ph/wp-content/uploads/GENERAL-MATHEMATICS.pdf) · [Three-term school calendar order](https://www.deped.gov.ph/wp-content/uploads/DO_s2026_009r.pdf)
- DepEd Order No. 015, s. 2026 provides the revised classroom assessment policy for the phased rollout starting SY 2026–2027. Its formative section covers collecting evidence, adjusting instruction, giving feedback, and involving learners in review and reflection. Table 1 includes Key Stage 4 examples such as authentic tasks and revision cycles. The order separates formative evidence from grade computation. [Revised classroom assessment guidelines, PDF pages 6–7](https://www.deped.gov.ph/wp-content/uploads/DO_s2026_015r.pdf#page=6)
- DepEd Order No. 044, s. 2021, section 2.4, informs the support and access examples. Record the learning task, the action observed, and any support used. [Assessment accommodations, PDF page 13](https://www.deped.gov.ph/wp-content/uploads/2021/11/DO_s2021_044.pdf#page=13)

## Review before classroom use

- The 47 rule templates map to individual competencies in the guide. Numeric mastery thresholds, the observation window, ranking points and difficulty targets are blank. The evidence descriptions are proposed e-ISCMS rubrics for local review. The demo's 75% threshold belongs to its existing fictional rules.
- The 38 instrument entries are 19 pairs of original formative and follow-up task outlines. Choose or develop the actual prompts and scoring guides off-system. Set a comparison group only after reviewers confirm that the two instruments support a valid comparison.
- The 45 indicators describe classroom evidence, peer review, revision, and use of support. They are proposed classroom observations. They carry no official DepEd behavior rating and have no effect on mastery.
- Imported items begin as **Draft**. Administrators can review them through the existing workflow. Drafts are excluded from assessment and observation entry and from rule evaluation. Instruments and indicators also start inactive.

After applying migrations, run `pnpm demo:catalog` to add the drafts to an existing local demo without resetting its data. A fresh `pnpm demo` includes them. The import preserves edits to previously imported records.
