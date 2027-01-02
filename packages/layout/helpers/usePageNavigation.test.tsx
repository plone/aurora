import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { expect, it } from 'vitest';
import { usePageNavigation } from './usePageNavigation';

it('goes to another address of the page, and says when it loads', async () => {
  let finish = () => {};
  const Page = () => {
    const { navigate, isLoading } = usePageNavigation();
    const { search } = useLocation();
    return (
      <>
        <button onClick={() => navigate('/page?Subject=a')}>Filter</button>
        <button onClick={() => navigate('/other')}>Leave</button>
        <p>{isLoading ? 'loading' : `at ${search}`}</p>
      </>
    );
  };
  const loader = ({ request }: { request: Request }) =>
    new URL(request.url).search || request.url.endsWith('/other')
      ? new Promise<null>((resolve) => {
          finish = () => resolve(null);
        })
      : null;
  const router = createMemoryRouter(
    [
      { path: '/page', loader, element: <Page /> },
      { path: '/other', loader, element: <p>Other page</p> },
    ],
    { initialEntries: ['/page'], hydrationData: { loaderData: { '0': null } } },
  );
  render(<RouterProvider router={router} />);

  await act(async () => screen.getByText('Filter').click());
  expect(screen.getByText('loading')).toBeInTheDocument();
  await act(async () => finish());
  expect(screen.getByText('at ?Subject=a')).toBeInTheDocument();

  // Another page isn't a search.
  await act(async () => screen.getByText('Leave').click());
  expect(screen.queryByText('loading')).toBeNull();
  await act(async () => finish());
  expect(screen.getByText('Other page')).toBeInTheDocument();
});
