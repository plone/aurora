import { createSlatePlugin } from 'platejs';
import { toPlatePlugin } from 'platejs/react';
import { AlertElement } from './AlertElement';
import { AlertElementStatic } from './AlertElementStatic';

export const ALERT_KEY = 'alert';

/** The holiday alert for the Public UI renderer. */
export const BaseAlertPlugin = createSlatePlugin({
  key: ALERT_KEY,
  node: { isElement: true, component: AlertElementStatic },
});

/** The holiday alert for the editor. */
export const AlertPlugin = toPlatePlugin(BaseAlertPlugin, {
  node: { component: AlertElement },
  rules: { break: { empty: 'reset' } },
});
