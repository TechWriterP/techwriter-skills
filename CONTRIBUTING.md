# Contributing

Thank you for helping improve these skills. To report a wrong rule or a problem with a review, [open an issue](https://github.com/TechWriterP/techwriter-skills/issues). Include the text that you reviewed, if you can share it, and the result that you expected.

## Repository layout

| Folder | Contents |
| --- | --- |
| `.claude-plugin` | The marketplace file that lists the plugins |
| `plugins` | One folder for each plugin, which is what users install |
| `tests` | Automated tests and comparison samples, one folder for each plugin |
| `tools` | Scripts and source files for maintainers, such as the reference file generator and the icon drawing |

## Change a rule in the Microsoft style reviewer

1. Edit `checklist.json` or `rules.json` in `plugins/ms-style-reviewer/skills/ms-style-reviewer/data`.
2. Generate the reference files:

   ```text
   node tools/build-ms-references.js
   ```

3. Run the tests:

   ```text
   node tests/ms-style-reviewer/test.js
   ```

Write each rule in your own words. Don't copy text from a style guide. If a rule isn't in the Microsoft guide, set `"source": "general"` on the checklist row, so that reviews label it as general guidance.

## Release a new version

1. Update the version in `plugins/ms-style-reviewer/.claude-plugin/plugin.json`.
2. Add the changes to `plugins/ms-style-reviewer/CHANGELOG.md`.
3. Run the tests, and confirm that the checks pass on GitHub.
4. Create a tag such as `v0.3.0`, and publish a GitHub release with the changelog entry.

Users get the new version when they update the marketplace and the plugin.
