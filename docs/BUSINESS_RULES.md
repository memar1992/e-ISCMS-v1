# Business rules

Use the instrument to map the competency. Calculate the competency percentage as attained score divided by maximum score times 100. Compare using `attained × 100 >= maximum × threshold`. Gap magnitude is the positive difference in percentage points. Save the mastery decision before rounding for display. Retrieve reviewed, active behavior within the rule lookback and the assessed section. Score each distinct indicator once.

An eligible activity is active, approved for the workspace and aligned to the competency. Apply configured exclusions, required matches and difficulty targets. Sum alignment, difficulty and applicable behavior points. The source implementation awards difficulty points according to the distance between the actual gap and a configured target. Sort by total descending and UUID ascending. Persist up to three with rule, activity and evidence snapshots.

The actual start must be after documented gap identification and activity selection, and the completion follows the start. Timeliness is elapsed hours from gap identification. After completion, one follow-up result closes the cycle and can open a new one. Preserve the pretest threshold for comparison. Equal maxima use raw points for comparable instruments. Different maxima use a percentage scale only if the rule allows it and the instruments are comparable.
