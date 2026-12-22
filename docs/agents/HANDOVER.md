# Handover rules

Write a handover whenever you stop with work unfinished, finish a task, or pass work to another agent or person. Assume the reader has never seen your chat.

## Steps

1. Leave the tree in a known state. If it does not build, say so in the first line.
2. Run the checks in `AGENTS.md` section 5 and keep the results.
3. Update `STATUS.md`: your task's state, the date, and any new question for a human.
4. Copy `handovers/TEMPLATE.md` to `handovers/YYYY-MM-DD-<lane>-<topic>.md` and fill it in.
5. Release your claim in `STATUS.md` if you will not be the one continuing.

## Rules

- Keep it under one page. Link to files and lines instead of pasting code.
- Separate what you **ran** from what you **think**.
- List what you tried that failed, so nobody repeats it.
- List uncommitted files, for this repo and for each submodule.
- Say what a human decided, and who. Never record your own choice as a human decision.
- Do not edit an old handover. Write a new one.
- No passwords, keys or personal details.
- If a handover and `STATUS.md` disagree, `STATUS.md` wins. If either disagrees with the code, the code wins: fix the document.
