import type { PlateConfig } from '../../types';

import { RichTextEditorKit } from '../../components/editor/richtext-editor-kit';

/**
 * The rich text editor: paragraphs, headings, lists, links, and bold and italic
 * text, with a fixed toolbar, and no blocks. For the rich text fields of
 * content, with `RichTextEditor` and the converters of `richtext-html`.
 */
const richtextEditor: PlateConfig = {
  plugins: [...RichTextEditorKit],
};

export default richtextEditor;
