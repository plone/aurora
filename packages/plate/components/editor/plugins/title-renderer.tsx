import { createSlatePlugin } from 'platejs';
import { toPlatePlugin, type PlateElementProps } from 'platejs/react';
import { BlockInnerContainer } from '../../ui/block-inner-container';
import { useRendererSlot } from '../renderer-slots';

export const TITLE_BLOCK_TYPE = 'title';

/**
 * The slot rendered right after the page title, for example for a byline.
 */
export const BELOW_TITLE_SLOT = 'belowTitle';

function TitleRendererElement(props: PlateElementProps) {
  const belowTitle = useRendererSlot(BELOW_TITLE_SLOT);

  return (
    <>
      {/* Styled by `.slate-title` in `styles/content.css`, as in the editor. */}
      <h1 {...props.attributes} className="slate-title">
        <BlockInnerContainer>{props.children}</BlockInnerContainer>
      </h1>
      {belowTitle ? (
        <div className="slate-below-title" contentEditable={false}>
          <BlockInnerContainer>{belowTitle}</BlockInnerContainer>
        </div>
      ) : null}
    </>
  );
}

export const BaseTitleRendererBlockPlugin = createSlatePlugin({
  key: TITLE_BLOCK_TYPE,
  node: {
    component: TitleRendererElement,
    isElement: true,
    type: TITLE_BLOCK_TYPE,
  },
});

export const TitleRendererBlock = toPlatePlugin(BaseTitleRendererBlockPlugin);
