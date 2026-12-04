---
name: dashboard-antd-ui
description: Implement and review dense React dashboard views using Ant Design, Tailwind layout utilities, TanStack Router and Query, Zustand, and Paraglide.
---

# Dashboard UI

- Use Ant Design for controls, tables, forms, modals, navigation, and feedback. Get semantic colors and other visual values from `theme.useToken()`. Switch themes with Ant Design's light and dark algorithms in `ConfigProvider`.
- Limit TailwindCSS to layout, spacing, and sizing. Leave Ant Design styling to its tokens and supported component props. Keep Tailwind's reset disabled.
- Use dense layouts that prioritize real data and useful controls. Exclude invented trends, decorative gradients, and floating AI widgets.
- Keep file routes and typed search parameters responsible for shareable filter, page, and tab state. Define reusable `queryOptions` near the API request and use route loaders to prefetch. Keep only client UI preferences in Zustand.
- Parse the shared API error envelope into a typed client error. Use global `QueryCache` and `MutationCache` callbacks for Ant Design notifications. Localize client-visible strings with Paraglide.
