# Documentation

## When
Setup, behavior, contracts, architecture or operations changed, or docs are wrong.

## Rules
- Each fact lives in one place; link to it elsewhere.
- Write for someone who has the repository and nothing else.
- Commands must have been run as written.
- Never include credentials, private hosts or client data.

## Workflow
1. Pick the document: README for setup, OpenAPI for contracts, ADR for
   decisions, runbook for operations, progress file for status.
2. Update the existing document before creating another.
3. Run the commands and follow the links.
4. Delete statements the change made false.

## Output
Updated documents in the same change as the code.

## Checklist
- [ ] A new developer can start the app from the README
- [ ] Every environment variable is in `.env.example` with a safe sample
- [ ] No duplicated or stale section remains

## Avoid
- Documents that restate the code
- A new summary file for every task
