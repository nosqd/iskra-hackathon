# Quality gates

Use Node.js 24 and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile` and `pnpm hooks:install` after cloning. The pre-commit hook checks formatting and lint on staged supported files. If a staged file needs formatting, review and stage the change before retrying. Keep the lint and format configurations aligned with generated and vendored file exclusions.

- `pnpm format` formats authored files.
- `pnpm check` checks formatting, lint, and strict TypeScript types.
- `pnpm build` runs the gates before building the workspace.
- GitHub Actions runs the same gates before building both images. Default-branch and version-tag pushes publish images to GHCR. Pull requests build images for verification.
