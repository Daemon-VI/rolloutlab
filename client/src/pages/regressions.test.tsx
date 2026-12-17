import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Flag } from '../api/types';
import { FlagPage } from './FlagPage';
import { ShopPage } from './ShopPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const flag: Flag = {
  key: 'new-checkout', name: 'New checkout', description: '', enabled: false,
  rolloutPercentage: 100, allowlist: [], version: 1, updatedAt: '2026-01-01T00:00:00Z',
};
const classic = { userId: 'user-001', enabled: false, reason: 'OUTSIDE_ROLLOUT' };
const failure = (message: string, status = 503) => Response.json({ error: { message } }, { status });

function openFlag(options: { conflict?: boolean; failPreview?: boolean; failRefresh?: boolean } = {}) {
  const user = userEvent.setup();
  const patches: unknown[] = [];
  let saved = flag;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = '/api/flags/new-checkout';
    if (url === path && init.method === 'GET') return Response.json(saved);
    if (url === path && init.method === 'PATCH') {
      const patch = JSON.parse(String(init.body));
      patches.push(patch);
      if (options.conflict) return failure('Another editor changed this flag', 409);
      saved = { ...saved, ...patch, version: saved.version + 1 };
      return Response.json(saved);
    }
    if (url === path + '/history') {
      if (options.failRefresh && saved.version > 1) return failure('History refresh failed');
      return Response.json([{
        _id: '1', actor: 'editor@example.com', action: 'created', flagKey: flag.key,
        createdAt: flag.updatedAt, changes: [{ field: 'rolloutPercentage', after: 100 }],
      }]);
    }
    if (url === '/api/simulate') {
      const { flag: rules } = JSON.parse(String(init.body));
      if (options.failPreview && rules.rolloutPercentage !== saved.rolloutPercentage) {
        return failure('Simulation failed');
      }
      return Response.json([classic]);
    }
    throw new Error(`Unexpected ${init.method} ${url}`);
  });
  render(
    <MemoryRouter initialEntries={['/flags/new-checkout']}>
      <Routes><Route path="/flags/:key" element={<FlagPage />} /></Routes>
    </MemoryRouter>,
  );
  return { user, patches };
}

async function changeRollout() {
  // jsdom does not implement dragging a range input.
  fireEvent.change(await screen.findByRole('slider', { name: 'Rollout' }), { target: { value: '10' } });
}

it('turns on the flag at the displayed rollout instead of the saved 100%', async () => {
  const { user, patches } = openFlag();
  await changeRollout();
  await user.click(screen.getByRole('button', { name: 'Turn on at 10%' }));
  await screen.findByRole('button', { name: 'Turn off for everyone' });
  expect(patches).toEqual([expect.objectContaining({ enabled: true, rolloutPercentage: 10 })]);
});

it('shows the conflict message and Reload flag after a 409', async () => {
  const { user } = openFlag({ conflict: true });
  await user.click(await screen.findByRole('button', { name: 'Turn on at 100%' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Another editor changed this flag');
  screen.getByRole('button', { name: 'Reload flag' });
});

it('clears sample users when a new preview fails', async () => {
  openFlag({ failPreview: true });
  await screen.findByRole('button', { name: /user-001,/ });
  await changeRollout();
  await screen.findByText('Simulation failed');
  screen.getByRole('heading', { name: 'Preview unavailable' });
  expect(screen.queryAllByRole('button', { name: /^user-/ })).toHaveLength(0);
});

it('keeps the previous history visible when refresh after saving fails', async () => {
  const { user } = openFlag({ failRefresh: true });
  await screen.findByText('editor@example.com');
  await user.click(screen.getByRole('button', { name: 'Turn on at 100%' }));
  await screen.findByText('History refresh failed');
  within(screen.getByRole('region', { name: 'Change history' })).getByText('editor@example.com');
});

function openShop(evaluate: (userId: string) => Response | Promise<Response>) {
  const user = userEvent.setup();
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url !== '/api/evaluate') throw new Error(`Unexpected ${url}`);
    return evaluate(JSON.parse(String(init.body)).userId);
  });
  render(<MemoryRouter><ShopPage /></MemoryRouter>);
  return user;
}

it('shows a public decision without a reason', async () => {
  openShop((userId) => Response.json({ flagKey: flag.key, userId, enabled: false }));
  await screen.findByText('New checkout is off for user-001.');
});

it('distinguishes a missing flag from other failures', async () => {
  openShop(() => failure('Missing', 404));
  await screen.findByText(/The new-checkout flag is missing/);
  screen.getByRole('heading', { name: 'Classic checkout' });
});

it('falls back to classic checkout when evaluation fails', async () => {
  openShop(() => failure('Evaluation failed'));
  await screen.findByText(/The flag check failed/);
  screen.getByRole('heading', { name: 'Classic checkout' });
  screen.getByRole('button', { name: 'Continue' });
  expect(screen.queryByRole('button', { name: 'Place order' })).toBeNull();
});

it('ignores a late response for the previous shopper', async () => {
  let finishFirst!: (response: Response) => void;
  const first = new Promise<Response>((resolve) => { finishFirst = resolve; });
  const user = openShop((userId) => userId === 'user-001'
    ? first
    : Response.json({ flagKey: flag.key, userId, enabled: true }));

  await user.selectOptions(screen.getByRole('combobox', { name: 'Shopper' }), 'user-002');
  await screen.findByText(/New checkout is on for user-002/);
  // Deliver the old response even if the client already cancelled the request.
  await act(async () => { finishFirst(Response.json({ flagKey: flag.key, userId: 'user-001', enabled: false })); });
  screen.getByRole('heading', { name: 'New one-page checkout' });
  screen.getByRole('button', { name: 'Place order' });
  expect(screen.queryByText('Classic checkout')).toBeNull();
});
