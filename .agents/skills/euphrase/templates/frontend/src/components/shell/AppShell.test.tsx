import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Box, House, ShoppingCart } from 'lucide-react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppShell, type SidebarStyle } from './AppShell';
import type { NavArea } from './navigation';

const areas: NavArea[] = [
  { label: 'Home', icon: House, to: '/app' },
  {
    label: 'Sales',
    icon: ShoppingCart,
    to: '/app/orders',
    pages: [
      { label: 'Orders', to: '/app/orders' },
      { label: 'Quotes', to: '/app/quotes' },
    ],
  },
  { label: 'Stock', icon: Box, to: '/app/products', pages: [{ label: 'Products', to: '/app/products' }] },
];

function Address() {
  return <output>{useLocation().pathname}</output>;
}

function show(sidebar: SidebarStyle, path = '/app/orders/12') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppShell sidebar={sidebar} areas={areas} logo="Product" mark="P">
        <Address />
      </AppShell>
    </MemoryRouter>,
  );
}

beforeEach(() => localStorage.clear());

describe('AppShell', () => {
  it.each<SidebarStyle>(['classic', 'rail', 'floating'])('marks one current page in the %s style', (style) => {
    show(style);
    const current = screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual(['Orders']);
  });

  it('opens one area at a time', async () => {
    show('classic');
    const stock = screen.getByRole('button', { name: 'Stock' });
    expect(screen.getByRole('button', { name: 'Sales' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(stock);
    expect(stock).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Sales' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('collapses to named icons and remembers it', async () => {
    show('classic');
    await userEvent.click(screen.getByRole('button', { name: 'Collapse menu' }));
    expect(screen.getByRole('link', { name: 'Stock' })).toBeInTheDocument();
    expect(localStorage.getItem('sidebar:collapsed')).toBe('true');
  });

  it('finds a page with the keyboard', async () => {
    show('rail');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(await screen.findByRole('combobox', { name: 'Page name' }), 'sales q{Enter}');
    expect(document.querySelector('output')).toHaveTextContent('/app/quotes');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the phone menu after choosing a page', async () => {
    show('floating');
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const drawer = await screen.findByRole('dialog', { name: 'Menu' });
    await userEvent.click(within(drawer).getByRole('link', { name: 'Quotes' }));
    expect(document.querySelector('output')).toHaveTextContent('/app/quotes');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
