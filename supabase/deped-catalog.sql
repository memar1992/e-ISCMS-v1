-- Local draft templates. Guide identifiers below are e-ISCMS identifiers.
do $$
declare
  administrator uuid;
  mathematics uuid;
  guide_url constant text := 'https://www.deped.gov.ph/wp-content/uploads/GENERAL-MATHEMATICS.pdf';
  assessment_url constant text := 'https://www.deped.gov.ph/wp-content/uploads/DO_s2026_015r.pdf';
  inclusive_url constant text := 'https://www.deped.gov.ph/wp-content/uploads/2021/11/DO_s2021_044.pdf#page=13';
begin
  if not exists (select from public.system_settings where demo) then
    raise exception 'Import these draft templates only into the local demonstration workspace.';
  end if;

  select id into strict administrator from public.profiles where email = 'admin@eiscms.test' and role = 'administrator';
  select id into strict mathematics from public.subjects where code = 'SUB-1' and general_mathematics;

  create temporary table deped_competency_templates (
    quarter integer,
    competency integer,
    page integer,
    title text,
    evidence text,
    code text generated always as (
      'SSHS-GM-Q' || quarter::text || '-' || lpad(competency::text, 2, '0')
    ) stored,
    primary key (quarter, competency)
  ) on commit drop;

  insert into deped_competency_templates (quarter, competency, page, title, evidence) values
    (1, 1, 2, 'Convert wages and earnings', 'Match the pay period to the stated rate. Show how allowances, overtime, or job output affect the total in the scenario.'),
    (1, 2, 2, 'Apply percentage changes to prices and earnings', 'Identify the original amount and the direction of change. Explain the result using the correct base, especially when changes are applied in sequence.'),
    (1, 3, 2, 'Distinguish gross and take-home pay', 'Use the stated benefits and deductions to build a gross-to-net calculation. Identify which amount is used as the basis for each adjustment.'),
    (1, 5, 3, 'Extend number patterns', 'Produce the next term and explain how it follows from earlier terms, including when the next term depends on two previous values.'),
    (1, 6, 3, 'Explain the rule behind a pattern', 'Use several given terms to justify a rule and check that it also generates a term beyond the examples.'),
    (1, 7, 3, 'Compare arithmetic and geometric sequences', 'Use successive differences or ratios to classify a sequence. Explain the feature that distinguishes the two kinds.'),
    (1, 8, 3, 'Use sequences to model a problem', 'Identify the starting term, the change or growth factor, and the term required. Interpret the result in the original situation.'),
    (1, 9, 3, 'Distinguish a sequence from its series', 'Show the difference between a list of terms and a sum. Match each representation to a context where it is useful.'),
    (1, 11, 3, 'Translate between summation notation and expanded terms', 'Match the index, bounds, and expression to an expanded sum. Verify the first and last terms.'),
    (1, 12, 3, 'Calculate finite sums of sequences', 'Select or justify an appropriate sum method, account for the number of terms, and check the total against the given series.'),
    (1, 14, 3, 'Model recurring loan payments', 'Identify the periods and amounts involved in an example repayment schedule and connect them to a sequence or cumulative sum.'),

    (2, 2, 4, 'Convert measurements between units', 'Set up a valid conversion factor, cancel the original unit, and report the result with the requested unit and precision.'),
    (2, 3, 4, 'Find the exterior area of solids', 'Identify the exposed surfaces, avoid counting shared faces on a composite object, and report area in square units.'),
    (2, 4, 4, 'Calculate volumes of solids', 'Decompose a composite solid or choose the appropriate volume formula. Use consistent dimensions and cubic units.'),
    (2, 5, 4, 'Use scales on plans and maps', 'Apply the stated scale in the correct direction. Check that measured and actual distances use compatible units.'),
    (2, 6, 4, 'Convert an amount between currencies', 'Use the fictional exchange rate in the right direction and state which currency the result is in.'),
    (2, 7, 4, 'Convert schedule times and durations', 'Convert or compare start times and durations in an everyday schedule. Account for a date change where applicable.'),
    (2, 8, 4, 'Convert temperatures in context', 'Use the correct conversion direction and temperature scale. Explain whether the converted result is reasonable in the scenario.'),
    (2, 9, 4, 'Classify families of functions', 'Match the shape of a graph or the structure of a formula to its function family. Use a characteristic feature as evidence.'),
    (2, 10, 4, 'Sketch graphs of common function families', 'Locate key points and relevant restrictions. Draw the expected shape with a consistent axis scale.'),
    (2, 11, 4, 'Model practical situations with functions', 'Define the inputs and outputs, choose a suitable function, and check that the model answers the original question.'),
    (2, 12, 4, 'Represent a rule that changes between intervals', 'Write a rule for each interval and mark the boundary conditions so every input has the appropriate output.'),
    (2, 13, 4, 'Solve practical piecewise-function problems', 'Choose the correct interval, use its rule, and check the result at any boundary relevant to the problem.'),
    (2, 16, 5, 'Choose suitable summaries for a dataset', 'Select a measure of center and a measure of spread suited to the question, data shape, and any extreme values.'),
    (2, 18, 5, 'Interpret summary statistics for a decision', 'Explain what the center and spread show in context, including what a single number would hide.'),

    (3, 1, 5, 'Relate right-triangle ratios to a model', 'Label sides relative to the chosen angle and connect a ratio of side lengths to the given object.'),
    (3, 2, 5, 'Find an area when the triangle is not right-angled', 'Choose an area method that fits the available lengths and angles. Show why the inputs meet that method’s requirements.'),
    (3, 3, 5, 'Solve distance and angle problems with triangles', 'Represent the situation with a labeled triangle. Use the relevant angle or bearing, then interpret the result.'),
    (3, 5, 5, 'Find the area and boundary length of a floor plan', 'Identify the edges and regions involved. Keep linear units for the boundary and square units for the area.'),
    (3, 6, 6, 'Determine container volume and usable capacity', 'Use compatible dimensions, show the volume calculation, and convert to the requested capacity unit.'),
    (3, 8, 6, 'Distinguish counts from continuous measurements', 'Identify what the variable represents and whether its possible values are counted or measured.'),
    (3, 9, 6, 'Calculate the center and spread of a discrete distribution', 'Use probability weights to calculate expected value and variability. Explain what the quantities mean in the scenario.'),
    (3, 11, 6, 'Standardize and unstandardize normal values', 'Use the mean and standard deviation to move between the original scale and the standardized scale in either direction.'),
    (3, 12, 6, 'Read normal probabilities and percentiles', 'Identify the correct region of the distribution and interpret the resulting probability or percentile.'),
    (3, 14, 6, 'Demonstrate a random sampling method', 'Define the group eligible for selection and show a reproducible method in which the specified random selection can occur.'),
    (3, 16, 6, 'Distinguish sample and population quantities', 'Identify the sample and population, classify the reported quantity, and justify the type of sampling used.'),

    (4, 1, 7, 'Model growth with compound interest', 'Match rate and number of periods to the compounding schedule and explain the future amount in the hypothetical scenario.'),
    (4, 2, 7, 'Classify payment streams for annuities', 'Use a timeline to distinguish payment timing and how payment intervals relate to compounding intervals.'),
    (4, 3, 7, 'Calculate the value of an annuity', 'Identify payment timing and compounding, select the valuation date, and show the calculation on a timeline.'),
    (4, 6, 7, 'Calculate a business or consumer loan repayment', 'Separate interest and principal in the fictional repayment terms and connect the result to an outstanding balance.'),
    (4, 8, 7, 'State hypotheses for a question about a population', 'Identify the population quantity, formulate the comparison, and express the null and alternative for the stated question.'),
    (4, 10, 7, 'Choose and carry out a test of population means', 'Identify the comparison design, justify the test from the given information, and interpret the result conditionally.'),
    (4, 11, 8, 'Plot and describe a relationship between two variables', 'Place each pair on the correct axes and explain the direction and apparent strength of the pattern from the plot.'),
    (4, 12, 8, 'Draw and explain a line of best fit', 'Draw a line representative of the points and use it to explain a prediction within the observed range.'),
    (4, 13, 8, 'Interpret Pearson correlation for paired data', 'Check the scatter pattern, report the sign and strength of the linear association, and distinguish association from cause.'),
    (4, 18, 8, 'Compare forms of a conditional statement', 'Identify the condition and conclusion and distinguish a statement from its converse, inverse, and contrapositive.'),
    (4, 20, 8, 'Evaluate the truth of propositions in context', 'Use the given facts or a truth table to justify the truth value of the statement and any connected propositions.');

  insert into public.competencies (subject_id, code, name, description)
  select mathematics, code, title, evidence from deped_competency_templates
  on conflict (code) do nothing;

  insert into public.rule_versions (competency_id, version, label, require_behavior_match, alignment_rubric,
    behavior_rubric, normalize_different_maxima, validation, published_by, source)
  select c.id, 1, t.title, false, t.evidence,
    'Use classroom evidence to identify suitable support. Configure behavioral eligibility and suitability points through expert review.',
    false, 'draft', administrator, jsonb_build_object(
      'title', format('DepEd Grade 11 General Mathematics guide, Q%s competency %s', t.quarter, t.competency),
      'url', guide_url || '#page=' || t.page,
      'note', 'Draft rule template. Set the mastery threshold, observation lookback, and ranking parameters during local expert review.'
    )
  from deped_competency_templates t join public.competencies c on c.code = t.code and c.subject_id = mathematics
  on conflict (competency_id, version) do nothing;

  -- Each row defines an original initial task and a distinct follow-up task for a guide competency.
  insert into public.assessments (competency_id, code, title, kind, active, validation, source)
  select c.id, t.code || activity.suffix, activity.title, activity.kind, false, 'draft',
    jsonb_build_object(
      'title', format('DepEd Grade 11 General Mathematics guide, Q%s competency %s', t.quarter, t.competency),
      'url', guide_url || '#page=' || t.page,
      'note', activity.task
    )
  from (values
    (1, 1, 'Compare part-time pay offers', 'Provide two fictional offers with hourly and fixed weekly rates. Ask the learner to compute comparable weekly pay and show both calculations.',
      'Check earnings from a weekend assignment', 'Use a new two-day schedule with an hourly rate and a stated allowance. Ask for the total and a short explanation of which amounts recur.'),
    (1, 2, 'Track a school-supply price change', 'Give a starting price and two successive percentage changes. Ask for the selling price and the base used at each step.',
      'Compare two market discounts', 'Use a new product and two competing discount offers. Ask the learner to identify the lower final price and show how they decided.'),
    (1, 7, 'Sort savings and growth patterns', 'Present short tables for fixed additions and repeated percentage growth. Ask the learner to classify each pattern and show repeated differences or ratios.',
      'Classify seating and sharing patterns', 'Present a row-by-row seating design and a repeated doubling scenario. Ask for a classification and a check using consecutive terms.'),
    (1, 8, 'Predict the length of a display row', 'Use a display that grows by a fixed number of items each row. Ask for a later row and how the row number determines the result.',
      'Plan a revised display sequence', 'Change the row count and ask for a value at a different position from a new constant-growth pattern. Require the rule and a context-appropriate answer.'),
    (1, 12, 'Total a sequence of weekly deposits', 'Give an initial deposit, fixed increase and number of weeks. Ask for the cumulative amount and how many terms were included.',
      'Total supplies across display rows', 'Use a new arithmetic series in a classroom display. Ask for the total and one check using the first and last rows.'),

    (2, 2, 'Convert measurements for a poster', 'Give dimensions in centimeters and millimeters. Ask the learner to express both in a common unit and show the conversion factors.',
      'Convert dimensions on a new model', 'Provide a different object with dimensions in meters and centimeters. Ask for matching units and a reasonableness check.'),
    (2, 5, 'Compare routes on a scaled map', 'Provide two path measurements on a fictional scaled map. Ask for real distances and which route is shorter.',
      'Use the scale on a room plan', 'Give a new plan with a scale. Ask for two real dimensions and an explanation of what one unit on the drawing represents.'),
    (2, 9, 'Match formulas to graph families', 'Present a short set of unfamiliar graph and formula cards. Ask for matches justified by a feature such as curvature or an endpoint.',
      'Identify families from new graph sketches', 'Use new sketches or equations for the same families. Ask for classifications supported by the relevant features.'),
    (2, 13, 'Calculate a fare across pricing bands', 'Give a fictional fare table with a boundary. Ask what two rides cost and which formula applies at the boundary.',
      'Choose the right printing-price band', 'Use a different quantity-based price schedule. Ask for a price below and at a cutoff, with an explanation of the branch used.'),
    (2, 18, 'Compare typical delivery times', 'Give summaries of two fictional delivery datasets. Ask the learner to explain which is more consistent and what the centers suggest.',
      'Interpret two practice-session summaries', 'Use different center and spread values. Ask for a written comparison and what further information would improve the decision.'),

    (3, 1, 'Label ratios on a ramp diagram', 'Present a ramp diagram and label one angle. Ask the learner to identify opposite, adjacent and hypotenuse, then write a ratio.',
      'Choose a ratio for a support brace', 'Use a different right-triangle diagram and angle. Ask which ratio connects two named lengths and why.'),
    (3, 6, 'Calculate the capacity of a storage box', 'Give dimensions of a rectangular box in centimeters. Ask for capacity in the stated unit and a labeled calculation.',
      'Check the capacity of a second container', 'Use new dimensions and a different requested capacity unit. Ask the learner to show the conversion and check the answer.'),
    (3, 9, 'Analyze outcomes in a small game', 'Provide a valid probability table for scores in a fictional game. Ask for expected score, spread, and a sentence interpreting one result.',
      'Analyze a new scoring distribution', 'Use a separate valid distribution. Ask for expected value and variability and have the learner explain what they show about the outcomes.'),
    (3, 12, 'Read a normal-model cutoff', 'Give a fictional standardized score and a normal table. Ask for the probability above the cutoff and a sketch of the relevant region.',
      'Interpret a normal-model percentile', 'Give a different standard score. Ask for the percentile and an explanation of what percentage of outcomes it represents.'),

    (4, 1, 'Compare growth in a hypothetical savings plan', 'Provide a fictional starting amount, interest rate, and compounding schedule. Ask for the future value with the correct number of periods.',
      'Check a revised compounding schedule', 'Use a new amount and frequency. Ask for the future value and why the rate or time conversion changes.'),
    (4, 3, 'Evaluate a recurring savings timeline', 'Give equal deposits with the timing specified. Ask for the value at the end of the scenario and a labeled payment timeline.',
      'Evaluate a second recurring payment plan', 'Change the payment amount and timing within the same assessed skill. Ask for the requested value and the date at which it is measured.'),
    (4, 6, 'Break down a fictional installment payment', 'Give a hypothetical balance, rate, and payment. Ask for the interest portion, principal reduction, and remaining balance.',
      'Check the next payment in a different schedule', 'Use new loan figures stated in the prompt. Ask for a worked balance update that separates interest from principal.'),
    (4, 8, 'Frame a population-mean comparison', 'Describe a hypothetical claim about average waiting time. Ask for the population quantity and a matching null and alternative.',
      'Formulate hypotheses for a new measurement claim', 'Give a different claim about an average. Ask the learner to express both hypotheses and justify the direction of the comparison.'),
    (4, 13, 'Interpret a correlation in provided data', 'Present paired fictional measurements and a scatterplot. Ask for an interpretation of Pearson correlation and one limit on the conclusion.',
      'Interpret a new correlation with an unusual point', 'Use a second set of paired observations. Ask how an unusual point affects interpretation and what the correlation alone can support.')
  ) as x(quarter, competency, before_title, before_task, after_title, after_task)
  join deped_competency_templates t using (quarter, competency)
  join public.competencies c on c.code = t.code and c.subject_id = mathematics
  cross join lateral (values
    ('-F', x.before_title, x.before_task, 'initial'::public.assessment_kind),
    ('-R', x.after_title, x.after_task, 'reassessment'::public.assessment_kind)
  ) as activity(suffix, title, task, kind)
  on conflict (code) do nothing;

  insert into public.behavioral_indicators (code, name, definition, active, validation, source)
  select 'OBS-DRAFT-' || lpad(x.id::text, 2, '0'), x.name, x.definition, false, 'draft',
    jsonb_build_object(
      'title', case x.source_key
        when 'support' then 'DepEd Order 044, s. 2021, assessment accommodations'
        when 'elicitation' then 'DepEd Order 015, s. 2026, formative evidence and responsive instruction'
        when 'review' then 'DepEd Order 015, s. 2026, learner participation and self- and peer-assessment'
        else 'DepEd Order 015, s. 2026, Table 1, Key Stage 4 formative practices'
      end,
      'url', case when x.source_key = 'support' then inclusive_url else assessment_url || '#page=7' end,
      'note', 'Suggested classroom observation for local review. Record the task, opportunity, and support actually provided.'
    )
  from (values
    (1, 'elicitation', 'Restated the task in their own words', 'After the task was explained, the learner described the next action using their own wording or an agreed communication method.'),
    (2, 'elicitation', 'Asked which part of the prompt to answer', 'The learner pointed to or named a part of the prompt and asked whether it was the part to complete.'),
    (3, 'elicitation', 'Marked the given information before starting', 'The learner highlighted, copied, pointed to, or otherwise identified the quantities or facts given in the task.'),
    (4, 'elicitation', 'Identified what to find before calculating', 'The learner named or marked the quantity, question, or outcome they needed to determine.'),
    (5, 'elicitation', 'Chose a representation before solving', 'The learner began with a table, sketch, graph, model, or expression and used it to represent the task.'),
    (6, 'elicitation', 'Made a first attempt after seeing an example', 'Before an example there was no recorded attempt. After the example the learner began an item or showed a first step.'),
    (7, 'elicitation', 'Asked to see the first step modeled', 'The learner asked for a demonstration of how to begin a task without asking for the complete answer.'),
    (8, 'elicitation', 'Asked about a specific symbol or term', 'The learner identified the symbol or term and asked a question about its meaning in the current task.'),
    (9, 'elicitation', 'Stopped at a specific step and asked for help', 'The learner identified the step they had reached and asked what to do next.'),

    (10, 'task', 'Showed the calculation behind a response', 'The learner supplied written, spoken, or demonstrated steps that showed how a response was obtained.'),
    (11, 'task', 'Provided an answer without the requested working', 'The task called for working or reasoning, and the learner provided the result without the requested steps at that checkpoint.'),
    (12, 'task', 'Used a worked example as a reference', 'The learner referred to a provided example while working and showed which step or idea they were using.'),
    (13, 'task', 'Tried a second method after getting stuck', 'The learner set aside an unsuccessful attempt and began using a different method, diagram, or representation.'),
    (14, 'task', 'Returned to the prompt to confirm a condition', 'The learner reread or requested the stated condition and then checked or adjusted the work in response.'),
    (15, 'task', 'Checked a result against a stated constraint', 'The learner compared the result to a unit, limit, interval, scale, or other condition in the prompt.'),
    (16, 'task', 'Used a tool to check a result', 'The learner used an available calculator, spreadsheet, measuring tool, or graph to compare with a result they had obtained.'),
    (17, 'task', 'Explained a difference between two results', 'When given two results to compare, the learner identified a concrete step, assumption, or input that differed.'),
    (18, 'task', 'Left a specific part of the draft unfinished', 'At the announced checkpoint, one named step, section, or response in the draft remained open.'),

    (19, 'review', 'Shared a worked step with a partner', 'During an assigned pair activity, the learner offered a step from their own work for the partner to inspect or discuss.'),
    (20, 'review', 'Asked a partner to explain a step', 'During pair review the learner named a step in the partner’s work and asked how or why it was used.'),
    (21, 'review', 'Compared approaches during group work', 'The learner identified a concrete similarity or difference between two methods proposed by the group.'),
    (22, 'review', 'Pointed out a place for a peer to check', 'While reviewing work against the task criteria, the learner pointed to a particular value, step, or explanation for the peer to verify.'),
    (23, 'review', 'Asked for evidence behind a group answer', 'The learner asked which calculation, example, or information supported a conclusion the group had reached.'),
    (24, 'review', 'Added a contribution after thinking time', 'The learner added an idea or response after the class was given time to prepare before sharing.'),
    (25, 'review', 'Submitted a written contribution during discussion', 'The learner contributed through a written note or another agreed response format during the discussion period.'),
    (26, 'review', 'Built on a classmate’s explanation', 'The learner referred to something a classmate had shown and connected it to an example, calculation, or next step.'),
    (27, 'review', 'Used a checklist to review a peer draft', 'The learner used supplied criteria to comment on a particular element of the draft rather than giving a general rating.'),

    (28, 'task', 'Revised a marked step after feedback', 'After receiving feedback on a specific step, the learner changed that part of the work in a new or annotated draft.'),
    (29, 'task', 'Requested clarification about written feedback', 'The learner pointed to a specific teacher or peer comment and asked how to interpret or act on it.'),
    (30, 'task', 'Applied recent feedback to a fresh task', 'The learner used a step or check discussed in feedback when attempting a new task on the same skill.'),
    (31, 'task', 'Identified which part of the draft changed', 'The learner marked or described a change between an earlier and a later version of the work.'),
    (32, 'task', 'Used criteria to find a missing part', 'While reviewing their own work, the learner identified a missing calculation, label, conclusion, or other stated requirement.'),
    (33, 'task', 'Set a specific next step in a learning log', 'The learner recorded one action to practice or check next after a formative task or feedback discussion.'),
    (34, 'task', 'Explained an error in an earlier attempt', 'The learner identified an earlier error and described how it affected the result.'),
    (35, 'task', 'Selected a work sample to show progress', 'The learner included a sample in a working portfolio and identified what it showed about a specific skill or change.'),
    (36, 'task', 'Named a question that remained after revision', 'After revising the task, the learner stated one point that still needed clarification or another practice opportunity.'),

    (37, 'support', 'Requested instructions in a usable format', 'The learner asked to hear, read, or see the current directions in another format. Record the requested format without inferring a reason.'),
    (38, 'support', 'Began work once materials were available', 'Record the named material or tool that was unavailable and the first action observed after the learner received it.'),
    (39, 'support', 'Used an agreed alternative response format', 'The learner demonstrated a step using the agreed format, such as a diagram, spoken response, or typed explanation.'),
    (40, 'support', 'Resumed after directions were broken into steps', 'The learner began or continued the task after the teacher presented one step at a time.'),
    (41, 'support', 'Requested more time for the current step', 'The learner explicitly asked for additional time to complete a named task or step during the supported work period.'),
    (42, 'support', 'Used a supplied organizer to plan an explanation', 'The learner put ideas, steps, or examples in the spaces provided by an outline or organizer for the task.'),
    (43, 'support', 'Asked for a readable copy of a graph or table', 'The learner requested a copy of an identified visual that was easier to read or access.'),
    (44, 'support', 'Checked a direction using an available reference', 'The learner independently consulted the written directions, a demonstrated procedure, or an agreed class reference.'),
    (45, 'support', 'Completed another step after a targeted prompt', 'After a prompt about a named part of the task, the learner demonstrated a next step. Record the prompt given.')
  ) as x(id, source_key, name, definition)
  on conflict (code) do nothing;
end $$;
