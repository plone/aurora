import config from '@plone/registry';
import { useRouteLoaderData } from 'react-router';
import type { RootLoaderData } from '@plone/types';
import { useTranslation } from 'react-i18next';
import prettybytes from 'pretty-bytes';
import Image from '../components/Image/Image';
import DocumentTitle from '../components/DocumentTitle/DocumentTitle';

export default function ImageView() {
  const { t } = useTranslation();
  const Container = config.getComponent('Container').component!;
  const Link = config.getComponent('Link').component!;
  const rootData = useRouteLoaderData<RootLoaderData>('root');

  if (!rootData) {
    return null;
  }

  const { content } = rootData;
  // The image fills the default container. It loads eagerly, so `sizes` cannot
  // start with `auto`, which only lazy loaded images support.
  const containerWidth =
    config.settings.layout?.containerWidths?.default ?? 940;
  const sizes = `(max-width: ${containerWidth}px) 100vw, ${containerWidth}px`;

  return (
    <Container width="default">
      <DocumentTitle>{content.title}</DocumentTitle>
      <p className="documentDescription">{content.description}</p>
      {content.image?.download ? (
        <Link href={content.image.download} download={content.image.filename}>
          <figure>
            <Image item={content} alt="" sizes={sizes} />
            <figcaption>
              {t('layout.contenttypes.common.size')}{' '}
              {prettybytes(content.image.size)}
              &nbsp; &mdash; &nbsp;
              {t('layout.contenttypes.image.download')}
            </figcaption>
          </figure>
        </Link>
      ) : (
        <span>No image</span>
      )}
    </Container>
  );
}
