import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { saveLocale, isLocale, type Locale } from './locale';
import type { Me } from '../api/types';

/** Current locale and a setter that saves the choice (and mirrors it to the account). */
export function useLanguage(): { locale: Locale; setLocale: (l: Locale) => void } {
  const { i18n } = useTranslation();
  const qc = useQueryClient();
  const locale: Locale = isLocale(i18n.language) ? i18n.language : 'en';

  const setLocale = useCallback(
    (next: Locale) => {
      saveLocale(next);
      void i18n.changeLanguage(next);
      if (qc.getQueryData<Me | null>(['me'])) {
        // Best effort: the preference is already saved in this browser.
        void api
          .PATCH('/me', { body: { locale: next } })
          .then((res) => {
            if (res.data) qc.setQueryData(['me'], res.data);
          })
          .catch(() => undefined);
      }
    },
    [i18n, qc],
  );

  return { locale, setLocale };
}
