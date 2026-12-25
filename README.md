# Tech writer skills

Free Claude skills for technical writers. Each skill is a separate plugin, so you can install only the ones you need.

| Plugin | What it does |
| --- | --- |
| [Microsoft style reviewer](plugins/ms-style-reviewer/README.md) | Reviews a draft against Microsoft Writing Style Guide principles, and updates your file after you approve the rewrite. |

> **Early release:** The plugins are new and have been tested on short sample drafts. To report a problem, [open an issue](https://github.com/TechWriterP/techwriter-skills/issues).

## Install a plugin in Claude Code

1. Add this collection:

   ```text
   /plugin marketplace add TechWriterP/techwriter-skills
   ```

2. Install a plugin, such as the Microsoft style reviewer:

   ```text
   /plugin install ms-style-reviewer@techwriter-skills
   ```

To get a newer version later, run `/plugin marketplace update techwriter-skills`, and then update the plugin. Each plugin's README describes how to use it, and its changelog lists what changed.

## Independence

This is an independent project. It isn't affiliated with, sponsored by, or endorsed by Microsoft or any other style guide publisher. Microsoft and other product names are trademarks of their owners.

## Contribute

To report a wrong rule or suggest a change, see [Contributing](CONTRIBUTING.md).

## License

[MIT](LICENSE). Bundled libraries keep their own licenses.
