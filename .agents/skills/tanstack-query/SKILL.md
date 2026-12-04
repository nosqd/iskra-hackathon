---
name: tanstack-query
description: Use TanStack React Query for typed query options, cache keys, global error handling, and invalidating data after mutations.
---

# TanStack Query

This project skill follows the upstream React Query v5 documentation.

- Use shared `queryOptions({ queryKey, queryFn })` factories across loaders, cache operations, and components. Include every variable used to fetch the data in the query key. Pass Query's abort signal into requests.
- Parse response data at the client boundary. Surface request failures once in the app's global `QueryCache` and `MutationCache` handlers using Ant Design feedback. Route components still own loading, empty, and recovery states.
- After mutations, invalidate affected key prefixes and await the invalidation when the refreshed data is part of the mutation's completion. Target list and detail keys deliberately. Use `setQueryData` when the response is authoritative for that exact key.
- Choose `staleTime` and retries based on how the data changes and how failures behave. Use Query for server state and Zustand for UI preferences.

[Query options](https://tanstack.com/query/latest/docs/framework/react/guides/query-options) · [QueryCache](https://tanstack.com/query/latest/docs/reference/QueryCache) · [MutationCache](https://tanstack.com/query/latest/docs/reference/MutationCache) · [Invalidation](https://tanstack.com/query/latest/docs/framework/react/guides/invalidations-from-mutations)
