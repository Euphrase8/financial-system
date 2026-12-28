# Naming conventions

| Thing | Style | Example |
| --- | --- | --- |
| React component and file | PascalCase | `CustomerTable.tsx` |
| Hook | camelCase with `use` | `useCustomers.ts` |
| Other TypeScript file | kebab-case or existing style | `format-money.ts` |
| Feature folder | kebab-case, plural domain | `features/customers/` |
| Type | PascalCase, no `I` prefix | `Customer`, `CreateCustomerInput` |
| Boolean | is, has, can, should | `canApprove` |
| Go package | Short, lowercase, no underscore | `customers` |
| Go file | snake_case by role | `service.go`, `service_test.go` |
| Go error | `Err` prefix | `ErrNotFound` |
| API path | Plural, kebab-case | `/api/v1/purchase-orders/{id}` |
| JSON field | snake_case, as in existing APIs | `created_at` |
| Table | Plural snake_case | `purchase_orders` |
| Primary and foreign key | `id`, singular plus `_id` | `customer_id` |
| Timestamp and date | `_at`, `_on` | `paid_at`, `due_on` |
| Money column | Minor units or `numeric`, with currency | `total_amount`, `currency` |
| Index and constraint | `idx_`, `uq_`, `fk_`, `ck_` | `idx_invoices_customer_id` |
| Permission | `resource:action` | `invoices:approve` |
| Environment variable | UPPER_SNAKE | `DATABASE_URL` |
| Branch | short kebab-case | `customer-import` |
| Task | Verb and outcome | `Add customer import` |

An existing project's consistent convention wins over this table.
