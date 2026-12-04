# Project instructions

Keep agent instructions, skill files, architecture decisions, and prompts in this file, `.agents/skills/`, and `ai/*.md`. The README is reserved for project usage.

## Before editing

- Read [the architecture](ai/architecture.md) and [the quality gates](ai/quality.md).
- Read [moleculer-backend](.agents/skills/moleculer-backend/SKILL.md) before changing API actions, data models, authentication, environment variables, or Telegram integration.
- Read [dashboard-antd-ui](.agents/skills/dashboard-antd-ui/SKILL.md) before changing the React app. Use the upstream skills listed in [the skills index](ai/skills.md) for the corresponding UI and data tasks.
- Apply [clean-code-and-lint-guardrails](.agents/skills/clean-code-and-lint-guardrails/SKILL.md) to all authored project code. Repository rules take precedence over external skill guidance.

## Before handing off

Automated tests are not required for this project. Do not add test files, test scripts, or test steps in CI. Verify changes through their normal entry points.

Run `pnpm check` before building or pushing. Keep changes scoped, verify them through their normal entry points, and summarize any checks that could not run. Generated files and vendored skills are exempt from the application formatting and lint rules.
