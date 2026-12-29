import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineKey, HiOutlineShieldCheck } from 'react-icons/hi';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';

export default function ForcePasswordChange() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changing, setChanging] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error(t('Passwords do not match'));
      return;
    }

    if (newPassword.length < 8) {
      toast.error(t('Password must be at least 8 characters long.'));
      return;
    }

    setChanging(true);
    try {
      await api.put('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword
      });

      toast.success(t('Password changed successfully'));

      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      storedUser.must_change_password = false;
      localStorage.setItem('user', JSON.stringify(storedUser));

      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to change password'));
    } finally {
      setChanging(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <div className="w-full max-w-md animate-fade-in">
        <div className="flex justify-end mb-2">
          <LanguageSwitcher />
        </div>
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-5">
            <BrandLogo variant="stacked" size="lg" showTagline />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('Change Your Password')}</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--accent-yellow)' }}>
            {t('You must change your password before continuing.')}
          </p>
        </div>

        {/* Form Card */}
        <div className="card p-8" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="form-label">{t('Current password')}</label>
              <input
                type="password"
                className="form-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t('Enter your current password')}
                required
                autoFocus
              />
            </div>

            <div>
              <label className="form-label">{t('New password')}</label>
              <input
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('Min 8 chars, 1 uppercase, 1 number, 1 special')}
                required
                minLength={8}
              />
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {t('At least 8 characters with 1 uppercase letter, 1 number, and 1 special character')}
              </p>
            </div>

            <div>
              <label className="form-label">{t('Confirm new password')}</label>
              <input
                type="password"
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('Re-enter your new password')}
                required
                minLength={8}
              />
            </div>

            <button
              type="submit"
              disabled={changing}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 text-base"
            >
              <HiOutlineKey className="w-4 h-4" />
              {changing ? t('Changing Password...') : t('Change Password')}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
            <button
              onClick={handleLogout}
              className="text-sm hover:underline" style={{ color: 'var(--text-muted)' }}
            >
              {t('Logout instead')}
            </button>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: 'var(--text-disabled)' }}>
          {t('VEYRO Inventory Hub — First Login Setup')}
        </p>
      </div>
    </div>
  );
}
