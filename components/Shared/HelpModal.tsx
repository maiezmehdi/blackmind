import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { nb } from '../../lib/b';
import { Sheet } from '../shell/Overlays';

const KEYS = ['create', 'document', 'edit', 'export', 'learn', 'accessibility', 'data'];

const HelpModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  return (
    <Sheet open={isOpen} onClose={onClose} title={t('ui.help')}>
      <div className="bm-list">
        {KEYS.map((k) => <details key={k} className="bm-faq" name="help"><summary>{nb(t(`ui.faq.${k}Q`))}<ChevronDown size={20} /></summary><p>{nb(t(`ui.faq.${k}A`))}</p></details>)}
      </div>
    </Sheet>
  );
};

export default HelpModal;
