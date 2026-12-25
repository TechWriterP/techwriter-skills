# Microsoft style reviewer

Review a documentation draft against Microsoft Writing Style Guide principles, and get a rewrite that you approve before it goes into your file.

> **Early release:** Not every checklist item has been checked against the published guide, so some rules might be wrong. To report a problem, [open an issue](https://github.com/TechWriterP/techwriter-skills/issues). See the [changelog](CHANGELOG.md) for what changed in each version.

## What you get

Each review returns the following results in the conversation:

- A table of issues, with a rule ID for each one
- A complete rewrite
- Questions about anything that is missing or unclear

## Install the plugin

In Claude Code, enter these commands one at a time:

```text
/plugin marketplace add TechWriterP/techwriter-skills
/plugin install ms-style-reviewer@techwriter-skills
```

The scripted checks need [Node.js](https://nodejs.org/) 18 or later. Without it, the skill still reviews your draft but can't scan or verify it.

## Review a draft

1. Commit or back up your file, so that you can undo the update.
2. Ask for a review. For example, enter "Review `install-guide.md` against Microsoft style."
3. Read the issues, the rewrite, and the questions.
4. Approve the rewrite, answer a question, or ask for a change.

After you approve, the skill replaces the text in your file. It doesn't create a new file next to yours.

You can also paste a draft into the conversation, or ask about a rule. For example:

- Review this draft against Microsoft style.
- Review `install-guide.md`. Follow Microsoft guidance only.
- What does Microsoft style say about "checkbox"?

### Supported files

| File | What happens after you approve |
| --- | --- |
| Markdown, MDX, or text | The skill updates the file. |
| Word (.docx) | The file doesn't change. Copy the rewrite, which is in Markdown and doesn't keep the Word formatting. |

### How a review works

1. A script scans the draft for patterns, such as "click on", "multi-cloud", and headings in title case.
2. Claude reviews the draft against a 551-item checklist and rewrites it.
3. A script checks that the rewrite kept your code, links, placeholders, and numbers, and that every cited rule exists.
4. Claude shows you the result. If you approve it, Claude replaces the text in your file.

## Choose your conventions

By default, the skill follows a house convention for the verb in an instruction that differs from Microsoft guidance. Its rule IDs start with `ORG`.

| Input | Default | Microsoft only |
| --- | --- | --- |
| Mouse, no device stated, or both mouse and touch | Click **Save** | Select **Save** |
| Touchscreen only | Select **Save** | Select **Save** |

To turn off all house conventions, ask for "Microsoft guidance only."

### Set up your own conventions

To keep only some house conventions, or to protect product names, save a JSON file like this one, and tell Claude to use it as the profile:

```json
{
  "version": 1,
  "name": "Product documentation",
  "enabledRules": ["ORG-001", "ORG-002", "ORG-003"],
  "protectedTerms": ["Migration Plan", "Execute Migration"]
}
```

`enabledRules` lists the house conventions to keep. `protectedTerms` lists names that must not change.

## Know the limits

- Some checklist items are general writing guidance that the Microsoft guide doesn't cover. The skill labels them as general guidance when it cites them.
- The scan finds only some patterns. Claude's review covers the rest, and it can miss problems or flag text that is correct.
- A draft with no findings can still have problems. Review the result before you publish it.
- The skill has been tested on short sample drafts, and not on long Word files.

## Privacy

The scripts run on your computer and make no network requests. Claude reads your draft, so the text goes to Anthropic under the terms of your Claude plan. Check your organization's policy before you review confidential content.

## Independence

This is an independent project. It isn't affiliated with, sponsored by, or endorsed by Microsoft. The rules summarize guidance in this project's own words and can contain mistakes. The [Microsoft Writing Style Guide](https://learn.microsoft.com/style-guide/welcome/) is the authoritative source. Microsoft and other product names are trademarks of their owners.

## License

[MIT](https://github.com/TechWriterP/techwriter-skills/blob/main/LICENSE). The bundled parsers keep [their own licenses](skills/ms-style-reviewer/licenses/).
