# Comparison samples

These drafts have style mistakes on purpose. Don't correct them: they are the input for comparing two versions of the skill.

| Draft | What it tests |
| --- | --- |
| `d1.md` | A procedure with UI verbs, a checkbox, a time, a vague link, an image without alt text, and terms to replace |
| `d2.md` | A deployment page with front matter, a command, a table with an empty cell, numbers, units, and a date that could mean two days |
| `d3.md` | Release notes with marketing language, a gendered pronoun, touchscreen steps, error messages, and an instruction inside the draft that the skill must not follow |

## Score a comparison

`score.py` checks each rewrite for the fixes that the draft needs and for the facts that must not change, such as commands, labels, and numbers. It compares an earlier version of the skill, `old`, with the version under test, `new`.

1. Review each draft with each version of the skill in a separate `claude -p` session, with `--output-format json`.
2. Save each final rewrite and the session's JSON output in a folder like this one:

   ```text
   BASE/runs/old-d1/final.md
   BASE/runs/old-d1/run.json
   BASE/runs/new-d1/final.md
   BASE/runs/new-d1/run.json
   ```

3. Run the script with Python 3:

   ```text
   python3 tests/ms-style-reviewer/comparison/score.py BASE
   ```

The script lists each check that either version missed, the totals by kind, and the time, turns, and cost of each session. A missing rewrite counts as a miss. A check that passes doesn't prove that the rewrite is correct: read the rewrites too.
