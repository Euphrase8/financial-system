# Performance optimization

## When
A measured or reported slowness, or a page or endpoint with a target.

## Starting targets
Adjust per project: LCP under 2.5s, INP under 200ms, CLS under 0.1, common API reads p95
under 300ms, initial JavaScript under about 250KB compressed.

## Rules
- Measure first, change one thing, measure again under the same conditions.
- Fix the largest cost. Order of suspicion: queries, payload size, request waterfalls,
  bundle, rendering.
- Never trade correctness or security for speed.
- Report numbers with how they were obtained, or make no claim.

## Workflow
1. Reproduce with realistic data volume.
2. Locate the cost: browser performance panel, request timing, `pprof`, `EXPLAIN (ANALYZE, BUFFERS)`.
3. Apply the matching fix:
   - Frontend: split routes, remove heavy packages, parallel requests, sized images,
     self-hosted fonts, virtualize beyond several hundred rows.
   - API: fewer queries, smaller responses, bounded concurrency, background work.
   - Database: indexes, query rewrite, pre-aggregation.
4. Cache last. Define key, lifetime, invalidation and tenant separation.
5. Add a check that would catch the regression.

## Output
Before and after numbers, cause and change.

## Checklist
- [ ] Same data and environment for both measurements
- [ ] Cache keys include tenant and permission scope
- [ ] Memory and error rate did not get worse

## Avoid
- `useMemo` everywhere
- A cache that hides a bad query
