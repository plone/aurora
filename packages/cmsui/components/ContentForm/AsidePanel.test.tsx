import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AsidePanel from './AsidePanel';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('AsidePanel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is a named region that opens and closes', () => {
    render(<AsidePanel label="Source">Body</AsidePanel>);

    expect(
      screen.getByRole('complementary', { name: 'Source' }),
    ).toBeInTheDocument();
    const toggle = screen.getByRole('button', {
      name: 'cmsui.editor.showAside',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(
      screen.getByRole('button', { name: 'cmsui.editor.hideAside' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the links of its content in a new tab, but not its anchors', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(
      <AsidePanel>
        <a href="/en/other">Other</a>
        <a href="#section">Section</a>
      </AsidePanel>,
    );

    // `fireEvent` returns false when the default action was prevented.
    expect(fireEvent.click(screen.getByText('Other'))).toBe(false);
    expect(open).toHaveBeenCalledWith(
      expect.stringMatching(/\/en\/other$/),
      '_blank',
      'noopener',
    );
    expect(fireEvent.click(screen.getByText('Section'))).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });
});
