# Software architecture

## When
A choice is expensive to reverse: boundaries, data model, tenancy, integration, infrastructure.

## Rules
- Start from requirements with numbers: users, records, peak rate, recovery needs.
- Default to a modular monolith with one PostgreSQL database.
- Split a service only for a proven difference in scale, isolation, ownership or runtime.
- Each piece of data has one owning module.
- Treat external systems as unreliable: timeout, retry with backoff, idempotency, and a visible failed state.

## Workflow
1. State the problem, constraints and quality goals.
2. Map modules, data owners and dependencies.
3. Compare two or three options, including the simplest, on cost, risk and reversibility.
4. Recommend one. State what would change the decision.
5. Walk through failure: dependency down, duplicate message, partial write, bad deploy.
6. Record it with `templates/development/ADR.md`. Draw a Mermaid diagram only if it clarifies.

## Output
Decision record, module map and risks.

## Checklist
- [ ] The simplest option was chosen, or rejected for a stated reason
- [ ] Security and tenant boundaries are on the map
- [ ] Backup, observability and rollback are covered

## Avoid
- Designing for imagined scale
- Queues, caches or event buses without a problem they solve
