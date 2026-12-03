import type { BlockViewProps } from '@plone/types';
import { useTranslation } from 'react-i18next';

type ChristmasBannerData = {
  greeting?: string;
  message?: string;
  decorations?: string;
  variant?: string;
};

/**
 * A coloured band with a greeting. Only the block contract's classnames
 * (`block-christmasBanner__<part>`): the theme's `content.css` styles it in
 * both the Public UI and the editor. Its band is a block theme
 * (`data-surface="block"`): the theme sets its colours with the block theme
 * properties, `@plone/layout` paints it, and the lines and muted text follow them.
 */
export default function ChristmasBannerView({ data }: BlockViewProps) {
  const { t } = useTranslation();
  const {
    greeting = t('xmasTheme.banner.greeting'),
    message = t('xmasTheme.banner.message'),
    decorations = '🎄 ❄️ 🎁',
    variant = 'evergreen',
  } = data as ChristmasBannerData;

  return (
    <div
      className="block-christmasBanner__band"
      data-variant={variant}
      data-surface="block"
    >
      <p className="block-christmasBanner__text">
        {greeting && (
          <strong className="block-christmasBanner__greeting">
            {greeting}
          </strong>
        )}
        {message && (
          <span className="block-christmasBanner__message">{message}</span>
        )}
      </p>
      {decorations && (
        <span className="block-christmasBanner__decorations" aria-hidden="true">
          {decorations}
        </span>
      )}
    </div>
  );
}
