import { useNotify, useTranslate } from '../provider/ControlPanelsProvider';
import { messages } from './messages';

/** Copies what failed, to send it to someone who can help. */
export function useCopyDetails() {
  const t = useTranslate();
  const notify = useNotify();
  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify({ title: t(messages.bulkCopied), variant: 'success' });
    } catch {
      notify({ title: t(messages.bulkCopyError), variant: 'error' });
    }
  };
}
