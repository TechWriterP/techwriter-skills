# Changelog

All notable changes to the Microsoft style reviewer plugin are listed here. Versions follow [semantic versioning](https://semver.org/).

## 0.3.0 (2026-12-22)

### Changed

- Rewrote 43 core checklist rows that didn't match the Microsoft Writing Style Guide.
- Labeled 48 checklist rows that the guide doesn't cover as general guidance. Reviews cite them as "(general guidance)", and `rules.js` shows the label.
- Use "touchscreen" as one word, as the guide does. A new word rule, MSWSG-WORD-0164, suggests it.

## 0.2.1 (2026-12-21)

### Added

- A README for the plugin.
- A plugin icon.

## 0.2.0 (2026-12-21)

### Changed

- The rewrite appears in the conversation, and the skill asks for your approval before it changes anything. After you approve, it updates the original Markdown, MDX, or text file. It no longer saves a separate revised file.
- The skill never writes to a Word file.

## 0.1.0 (2026-12-21)

### Added

- The first version of the skill: a pattern scan, a 551-item checklist, a complete rewrite, and a check that the rewrite keeps code, links, placeholders, and numbers.
