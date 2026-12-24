import type { Page } from '@playwright/test';

/**
 * The last email the backend sent. The acceptance backend doesn't deliver
 * any: it keeps them, until the next reset.
 */
export async function lastEmail(
  page: Page,
  apiURL: string = process.env.API_PATH ||
    `http://${process.env.BACKEND_HOST || '127.0.0.1'}:55001/${process.env.SITE_ID || 'plone'}`,
): Promise<string> {
  const response = await page.request.post(`${apiURL}/RobotRemote`, {
    headers: { Accept: 'text/xml', 'content-type': 'text/xml' },
    data: '<?xml version="1.0"?><methodCall><methodName>run_keyword</methodName><params><param><value><string>get_the_last_sent_email</string></value></param><param><value><array><data></data></array></value></param></params></methodCall>',
  });
  const encoded = (await response.text()).match(
    /<name>return<\/name>\s*<value><base64>([^<]*)</,
  )?.[1];
  if (!encoded) return '';
  // Quoted-printable: long lines are cut, and some characters are codes.
  const bytes = Buffer.from(encoded, 'base64')
    .toString('latin1')
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, code) =>
      String.fromCharCode(parseInt(code, 16)),
    );
  return Buffer.from(bytes, 'latin1').toString('utf-8');
}
