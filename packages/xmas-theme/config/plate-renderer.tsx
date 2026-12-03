import type { PlateRendererExtension } from '@plone/plate/extensions';
import { BaseAlertPlugin } from '../alert/plugin';

/** Renders the holiday alert in the Public UI. */
const extension: PlateRendererExtension = {
  plugins: [BaseAlertPlugin],
};

export default extension;
