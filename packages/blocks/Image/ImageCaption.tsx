type ImageCaptionProps = {
  title?: unknown;
  description?: unknown;
  /**
   * The element to render. A `figcaption` belongs inside a `figure`; the edit
   * view's frame is a `div`, so it renders a `div` instead.
   */
  as?: 'figcaption' | 'div';
};

const asText = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';

/**
 * The caption of an image block: its `title`, and its `description` below it,
 * as Volto's image block shows them. Renders nothing when both are empty.
 */
const ImageCaption = ({
  title,
  description,
  as: Component = 'figcaption',
}: ImageCaptionProps) => {
  const captionTitle = asText(title);
  const captionDescription = asText(description);

  if (!captionTitle && !captionDescription) return null;

  return (
    <Component className="block-image__caption">
      {captionTitle && (
        <span className="block-image__caption-title">{captionTitle}</span>
      )}
      {captionDescription && (
        <span className="block-image__caption-description">
          {captionDescription}
        </span>
      )}
    </Component>
  );
};

export default ImageCaption;
