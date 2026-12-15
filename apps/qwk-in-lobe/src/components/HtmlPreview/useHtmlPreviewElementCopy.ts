'use client';

import { copyToClipboard } from '@lobehub/ui';
import { toast } from '@lobehub/ui/base-ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { isHtmlPreviewElementCopyPayload } from './elementCopy';

type CopyToastHandlers = {
  onCopied: () => void;
  onFailed: () => void;
};

/**
 * Module singleton so chat markdown + inline preview + drawer can all call the
 * hook without stacking duplicate toasts for one click.
 */
let subscriberCount = 0;
let activeHandlers: CopyToastHandlers | null = null;

const onWindowMessage = (event: MessageEvent) => {
  if (!isHtmlPreviewElementCopyPayload(event.data)) return;
  if (!activeHandlers) return;

  const { html, ok } = event.data;
  const { onCopied, onFailed } = activeHandlers;

  if (ok) {
    onCopied();
    return;
  }

  void copyToClipboard(html)
    .then(() => {
      onCopied();
    })
    .catch(() => {
      onFailed();
    });
};

/**
 * Host-side listener for click-to-copy messages from HTML preview iframes.
 * The iframe copies when possible (user activation); the host shows a toast
 * and retries clipboard write if the in-frame copy failed.
 */
export const useHtmlPreviewElementCopy = () => {
  const { t } = useTranslation('components');

  useEffect(() => {
    activeHandlers = {
      onCopied: () => {
        toast.success(t('HtmlPreview.elementCopied'));
      },
      onFailed: () => {
        toast.error(t('HtmlPreview.elementCopyFailed'));
      },
    };

    if (subscriberCount === 0) {
      window.addEventListener('message', onWindowMessage);
    }
    subscriberCount += 1;

    return () => {
      subscriberCount = Math.max(0, subscriberCount - 1);
      if (subscriberCount === 0) {
        window.removeEventListener('message', onWindowMessage);
        activeHandlers = null;
      }
    };
  }, [t]);
};
