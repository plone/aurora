import type { PlateConfig } from '../../types';

import { TextEditorKit } from '../../components/editor/text-editor-kit';

/**
 * The text editor: paragraphs, headings, lists, links, and bold and italic
 * text, with a fixed toolbar, and no blocks. For the rich text fields of
 * content, with `TextEditor` and the converters of `richtext-html`.
 */
const textEditor: PlateConfig = {
  plugins: [...TextEditorKit],
};

export default textEditor;
