import { memo } from 'react';
import { HiOutlineX } from 'react-icons/hi';
import { useI18n } from '../i18n/I18nContext';

const Modal = memo(function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  const { t } = useI18n();
  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-overlay animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} />
      <div
        className={`relative rounded-lg shadow-lg w-full ${sizes[size]} max-h-[85vh] overflow-y-auto animate-slide-up`}
        style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-xl)' }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b sticky top-0 z-10" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--card-bg)' }}>
          <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h3>
          <button onClick={onClose} aria-label={t('Close')} className="p-1.5 rounded-md transition-colors" style={{ color: 'var(--text-muted)' }}>
            <HiOutlineX className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 py-5">
          {children}
        </div>
      </div>
    </div>
  );
});

export default Modal;
