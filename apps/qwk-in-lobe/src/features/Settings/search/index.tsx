'use client';

import { Flexbox } from '@lobehub/ui';
import { useTranslation } from 'react-i18next';

import SettingHeader from '@/features/Settings/features/SettingHeader';

import SearchEnginesPanel from './engines/SearchEnginesPanel';
import SearchForm from './features/SearchForm';

interface PageProps {
  showSettingHeader?: boolean;
}

const Page = ({ showSettingHeader = true }: PageProps) => {
  const { t } = useTranslation('qwksearch');

  return (
    <>
      {showSettingHeader && (
        <SettingHeader description={t('search.description')} title={t('search.title')} />
      )}
      <SearchForm />
      <Flexbox paddingBlock={8}>
        <SearchEnginesPanel />
      </Flexbox>
    </>
  );
};

export default Page;
