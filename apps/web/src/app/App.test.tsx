import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { App } from './App';

describe('App', () => {
  const html = renderToString(<App />);

  it('shows the product title as the page heading', () => {
    expect(html).toMatch(/<h1[^>]*>Protocolo SV Cloud<\/h1>/);
  });

  it('renders the call to action with the shadcn Button', () => {
    expect(html).toMatch(/<button[^>]*data-slot="button"[^>]*>Comenzar<\/button>/);
  });
});
