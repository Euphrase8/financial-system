import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, LoadingState } from '@/components/shared/States';

interface Product {
  id: string;
  name: string;
  stock: number;
}

const products: Product[] = [
  { id: '1', name: 'Cement 50 kg', stock: 420 },
  { id: '2', name: 'Roofing sheet', stock: 0 },
  { id: '3', name: 'Paint, white', stock: 64 },
];
const columns: Column<Product>[] = [
  { id: 'name', header: 'Product', cell: ({ name }) => name },
  {
    id: 'status',
    header: 'Status',
    cell: ({ stock }) => <StatusText status={stock ? 'in_stock' : 'out_of_stock'} tone={stock ? 'success' : 'danger'} />,
  },
  { id: 'stock', header: 'Stock', align: 'right', cell: ({ stock }) => stock },
];
const table = { columns, rowKey: ({ id }: Product) => id, emptyTitle: 'No products yet' };

function Example({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-3 text-[13px] font-medium text-muted">{title}</h2>
      <div className="overflow-hidden rounded-lg border border-line">{children}</div>
    </section>
  );
}

export function StatesPage() {
  const [failed, setFailed] = useState(true);
  return (
    <main className="mx-auto max-w-5xl border-line lg:border-x">
      <PageHeader title="Waiting, empty and failed" actions={<Link to="/">All designs</Link>} />
      <div className="grid items-start gap-x-6 gap-y-10 px-4 py-8 sm:px-6 lg:grid-cols-2">
        <Example title="First load">
          <DataTable {...table} label="First load" rows={undefined} />
        </Example>
        <Example title="Refreshing">
          <DataTable {...table} label="Refreshing" rows={products} refreshing />
        </Example>
        <Example title="One row is working">
          <DataTable {...table} label="One row is working" rows={products} busyRows={new Set(['2'])} />
        </Example>
        <Example title="Could not load">
          <DataTable
            {...table}
            label="Could not load"
            rows={failed ? undefined : products}
            error={failed ? 'Products could not be loaded.' : undefined}
            onRetry={() => setFailed(false)}
          />
        </Example>
        <Example title="Nothing yet">
          <DataTable
            {...table}
            label="Nothing yet"
            rows={[]}
            emptyArt="task"
            emptyDescription="Add your first product to start tracking stock."
            emptyAction={<Button variant="primary">Add product</Button>}
          />
        </Example>
        <Example title="No matches">
          <DataTable {...table} label="No matches" rows={[]} emptyTitle="No products match" emptyArt="search" emptyAction={<Button>Clear filters</Button>} />
        </Example>
        <Example title="Measured and unmeasured progress">
          <div className="grid gap-8 p-6">
            <Progress label="Uploading" value={0.64} />
            <Progress label="Preparing" />
          </div>
        </Example>
        <Example title="Page skeleton">
          <div role="status" className="grid gap-3 p-6">
            <span className="sr-only">Loading</span>
            <Skeleton className="h-6 w-1/2" />
            <Skeleton />
            <Skeleton className="w-4/5" />
          </div>
        </Example>
        <Example title="Loading a region">
          <LoadingState label="Loading products" rows={4} />
        </Example>
        <Example title="Empty-state illustrations">
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-6">
            <EmptyState compact art="directory" title="No people yet" />
            <EmptyState compact art="document" title="No documents" />
            <EmptyState compact art="leave" title="No leave requests" />
            <EmptyState compact art="reminder" title="No reminders" />
            <EmptyState compact art="recognition" title="No recognition yet" />
            <EmptyState compact art="announcement" title="No announcements" />
          </div>
        </Example>
      </div>
    </main>
  );
}
