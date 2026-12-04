---
name: clean-code-and-lint-guardrails
description: Apply the project's control flow, abstractions, code comments, UI localization, formatting, and lint rules.
---

# Clean code and lint guardrails

- Use early returns and guard clauses. Cap control-flow nesting at two levels.
- Prefer direct code and existing abstractions. Avoid speculative factories, repository base classes, and pass-through wrappers.
- Use comments only as `// HACK:`, `// FIXME:`, or `// TODO:` with concrete context. Use clear names and code structure to explain normal behavior.
- Every user-facing JSX string, including accessibility labels and empty states, comes from Paraglide's `m.key_name()` functions.
- Keep authored code clean under Oxlint and Oxfmt. Do not use `@ts-ignore`, lint suppressions, or formatting bypasses. Use the Git hook and CI checks as configured.
