import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FileViewWidget } from './FileViewWidget';

describe('FileViewWidget', () => {
  it('renders a link to download the file, with its name and size', () => {
    render(
      <FileViewWidget
        value={{
          download: '/en/report/@@download/file',
          filename: 'report.pdf',
          size: 2048,
          'content-type': 'application/pdf',
        }}
      />,
    );

    const file = screen.getByRole('link', { name: 'report.pdf' });
    expect(file).toHaveAttribute('href', '/en/report/@@download/file');
    // It downloads the file: the app's router doesn't open it.
    expect(file).toHaveAttribute('download', 'report.pdf');
    // The content type is the tooltip of the link's text.
    expect(screen.getByTitle('application/pdf')).toHaveTextContent(
      'report.pdf',
    );
    expect(file).toHaveAttribute('data-size-fmt', '2.05 kB');
  });

  it('renders nothing without a file to download', () => {
    const { container } = render(<FileViewWidget value={{}} />);

    expect(container).toBeEmptyDOMElement();
  });
});
