import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import Button from '../Button.astro';
import FormField from '../FormField.astro';
import Pagination from '../Pagination.astro';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (component: Parameters<AstroContainer['renderToString']>[0], props: Record<string, unknown>, slots?: Record<string, string>) =>
  container.renderToString(component, { props, slots });

describe('Button', () => {
  it('renders disabled with the spinner while loading', async () => {
    const html = await render(Button, { loading: true }, { default: 'Guardar' });
    expect(html).toMatch(/<button[^>]*\sdisabled(?=[\s=>])/);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('data-spinner');
  });

  it('does not render the spinner when idle', async () => {
    const html = await render(Button, {}, { default: 'Guardar' });
    expect(html).not.toContain('data-spinner');
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?=[\s=>])/);
  });

  it.each(['primary', 'secondary', 'danger'] as const)('keeps cursor-pointer in the %s variant', async (variant) => {
    const html = await render(Button, { variant }, { default: 'Acción' });
    expect(html).toContain('cursor-pointer');
  });
});

describe('FormField', () => {
  it('links the control to the error and renders the alert', async () => {
    const html = await render(FormField, { label: 'Correo', id: 'email', error: 'Correo inválido' }, { default: '<input id="email" />' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Correo inválido');
    const describedBy = /aria-describedby="([^"]+)"/.exec(html)?.[1];
    expect(describedBy).toBeDefined();
    expect(html).toContain(`id="${describedBy}"`);
  });

  it('renders no alert without an error', async () => {
    const html = await render(FormField, { label: 'Correo', id: 'email' }, { default: '<input id="email" />' });
    expect(html).not.toContain('role="alert"');
  });
});

describe('Pagination', () => {
  const buildHref = (page: number) => `?page=${page}`;

  it('disables Anterior on page 1', async () => {
    const html = await render(Pagination, { pageInfo: { currentPage: 1, lastPage: 3 }, buildHref });
    expect(html).toMatch(/aria-disabled="true"[^>]*>\s*Anterior/);
    expect(html).toContain('href="?page=2"');
  });

  it('links Anterior when there is a previous page', async () => {
    const html = await render(Pagination, { pageInfo: { currentPage: 2, lastPage: 3 }, buildHref });
    expect(html).toContain('href="?page=1"');
  });
});
