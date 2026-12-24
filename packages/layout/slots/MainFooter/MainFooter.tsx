import type { SlotComponentProps } from '../SlotRenderer';
import config from '@plone/registry';
import SectionWrapper from '../../components/SectionWrapper/SectionWrapper';
import clsx from 'clsx';

import styles from './MainFooter.module.css';
import Logo from '../Logo/Logo';

const Footer = (props: SlotComponentProps) => {
  const { content, location } = props;
  const Link = config.getComponent('Link').component!;
  const siteActions = content?.['@components']?.actions?.site_actions || [];

  return (
    <SectionWrapper
      section="footer"
      className={clsx(styles.footer, 'main-footer')}
    >
      {/* a11y: this order drives screen reader/tab order. Agave's grid
          (publicui.css) repositions these visually by grid-area, so
          reordering here without checking that CSS can break SC 1.3.2. */}
      <Logo content={content} location={location} />

      <ul>
        {siteActions?.length
          ? siteActions.map((item) => (
              <li className="item" key={item.id}>
                <Link className="item" href={item.url}>
                  {item?.title}
                </Link>
              </li>
            ))
          : null}
      </ul>

      {/* TODO: i18n properly */}
      <div className="footer-message">
        The Plone® Open Source CMS/WCM is © 2000-2024 by the Plone Foundation
        and friends. <br />
        Distributed under the GNU GPL license.
      </div>

      <a className="item powered-by" href="https://plone.org">
        Powered by Plone
      </a>
    </SectionWrapper>
  );
};

export default Footer;
