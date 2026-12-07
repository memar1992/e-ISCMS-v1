# Requirements

The primary reference is `eISCMS_Data_Flow_and_System_Functions.docx`, sections 1 through 7, and the accompanying IPOF diagram. The December 2026 project brief defines the technology, security, validation and acceptance requirements. The sibling Laravel repository supplies reference behavior for class score sheets, corrections, assignment scope, scoring rubrics and intervention handoffs.

| Stage          | Evidence or action                                                                          | Result                                                    |
| -------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Input          | Assigned teachers record observable events and manually enter externally scored assessments | Validated classroom evidence                              |
| Process        | Map the instrument, compare mastery, retrieve recent behavior, classify the learning gap    | Mastery decision and numerical gap                        |
| Output         | Apply reviewed competency, behavior and difficulty rules                                    | Up to three ranked activities with explanations           |
| Implementation | Mathematics teacher selects an activity and logs its actual start and completion            | Documented intervention and time to initiate              |
| Feedback       | Mathematics teacher enters a follow-up score                                                | Mastery and progress update, with another cycle if needed |

The administrator configures access, the roster, curriculum, instruments, educational rules and activity library. Subject teachers record observations for assigned classes. General Mathematics teachers manage the assessment and intervention cycle for assigned classes. Students and evaluators participate outside this application.

Expert decisions still pending include mastery thresholds, approved indicators and activities, scoring and eligibility criteria, comparison groups, behavior lookback and report templates. See [Assumptions](ASSUMPTIONS.md).
