# Tech writer skills

Free Claude skills for technical writers. Each skill is a separate plugin, so you can install only the ones you need.

| Plugin | What it does |
|---|---|
| `ms-style-reviewer` | Reviews and rewrites a draft against Microsoft Writing Style Guide principles. |

> **Early release:** `ms-style-reviewer` is at version 0.2.1. Not every checklist item has been checked against the published guide, so some rules might be wrong. Reviews have been tested on short sample drafts, and not on long Word files. To report a problem, [open an issue](https://github.com/TechWriterP/techwriter-skills/issues).

## Install a skill in Claude Code

1. Add this collection:

   ```
   /plugin marketplace add TechWriterP/techwriter-skills
   ```

2. Install the skill:

   ```
   /plugin install ms-style-reviewer@techwriter-skills
   ```

The scripted checks need [Node.js](https://nodejs.org/) 18 or later. Without it, the skill still reviews your draft but can't scan or verify it.

## Use the Microsoft style reviewer

Paste a draft, or name a Markdown, MDX, text, or Word file, and ask for a review. For example:

- Review this draft against Microsoft style.
- Review `install-guide.md`. Follow Microsoft guidance only.
- What does Microsoft style say about "checkbox"?

You get a table of issues with a rule ID for each one, a complete rewrite, and questions about anything that is missing or unclear. The skill shows the rewrite in the conversation and asks for your approval. After you approve, it updates your Markdown, MDX, or text file. It doesn't create a new file next to yours, and it never changes a Word file. A rewrite of a Word file is Markdown and doesn't keep the Word formatting.

### How a review works

1. A script scans the draft for patterns, such as "click on", "multi-cloud", and headings in title case.
2. Claude reviews the draft against a 551-item checklist and rewrites it.
3. A script checks that the rewrite kept your code, links, placeholders, and numbers, and that every cited rule exists.
4. Claude shows you the result. If you approve it, Claude replaces the text in your file.

Commit or back up your file before you approve, so that you can undo the change. Review the result before you publish it. A draft with no findings can still have problems.

### Click and select

By default, the skill follows a house convention that differs from Microsoft guidance:

| Input | Default | Microsoft only |
|---|---|---|
| Mouse, no device stated, or both mouse and touch | Click **Save** | Select **Save** |
| Touch screen only | Select **Save** | Select **Save** |

To follow Microsoft, ask for "Microsoft guidance only".

### Set up your own conventions

Save a JSON file like this one, and tell Claude to use it as the profile:

```json
{
  "version": 1,
  "name": "Product documentation",
  "enabledRules": ["ORG-001", "ORG-002", "ORG-003"],
  "protectedTerms": ["Migration Plan", "Execute Migration"]
}
```

`enabledRules` lists the house conventions to keep. `protectedTerms` lists names that must not change.

## Privacy

The scripts run on your computer and make no network requests. Claude reads your draft, so the text goes to Anthropic under the terms of your Claude plan. Check your organization's policy before you review confidential content.

## Independence

This is an independent project. It isn't affiliated with, sponsored by, or endorsed by Microsoft. The rules summarize guidance in this project's own words and can contain mistakes. The [Microsoft Writing Style Guide](https://learn.microsoft.com/style-guide/welcome/) is the authoritative source. Microsoft and other product names are trademarks of their owners.

## Change a rule

1. Edit `checklist.json` or `rules.json` in `plugins/ms-style-reviewer/skills/ms-style-reviewer/data`.
2. Run `node tools/build-ms-references.js`.
3. Run `node tests/ms-style-reviewer/test.js`.

## License

[MIT](LICENSE). The bundled parsers keep [their own licenses](plugins/ms-style-reviewer/skills/ms-style-reviewer/licenses/).
