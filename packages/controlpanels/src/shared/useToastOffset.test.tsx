import { render } from '@testing-library/react';
import { useToastOffset } from './useToastOffset';

function Page({ hasBar }: { hasBar: boolean }) {
  const ref = useToastOffset();
  return hasBar ? <div ref={ref} /> : null;
}

const offset = () =>
  document.documentElement.style.getPropertyValue('--toast-offset');

it('moves the toasts up only while the bar is on the page', () => {
  const height = vi
    .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
    .mockReturnValue(64);
  const { rerender, unmount } = render(<Page hasBar={false} />);
  expect(offset()).toBe('');

  rerender(<Page hasBar />);
  expect(offset()).toBe('64px');

  rerender(<Page hasBar={false} />);
  expect(offset()).toBe('');

  rerender(<Page hasBar />);
  unmount();
  expect(offset()).toBe('');
  height.mockRestore();
});
