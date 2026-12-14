import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { LockedTooltipButton } from '../components/ui/LockedTooltipButton';
import { ModalDialog } from '../components/ui/ModalDialog';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { canDeleteCustomer } from '../utils/businessRules';
import { formatDateTime } from '../utils/format';

export const Screen1AuthProfile: React.FC = () => {
  const { lang, t } = useI18n();
  const {
    db,
    activeCustomer,
    loginCustomer,
    signUpCustomer,
    logout,
    updateCustomerProfile,
    deleteCustomerAccount,
    setScreen,
    setStaffLoginModalOpen,
    showToast,
  } = useGeppetto();

  const [authMode, setAuthMode] = useState<'SIGN_IN' | 'SIGN_UP'>('SIGN_IN');
  const [submitting, setSubmitting] = useState(false);

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Sign-Up state
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpAddress, setSignUpAddress] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPw, setShowSignUpPw] = useState(false);

  // Profile edit state
  const [profileName, setProfileName] = useState(activeCustomer?.full_name ?? '');
  const [profilePhone, setProfilePhone] = useState(activeCustomer?.phone ?? '');
  const [profileAddress, setProfileAddress] = useState(activeCustomer?.default_address ?? '');
  const [profileCurrentPassword, setProfileCurrentPassword] = useState('');
  const [profileNewPassword, setProfileNewPassword] = useState('');
  const [showProfilePw, setShowProfilePw] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setProfileName(activeCustomer?.full_name ?? '');
    setProfilePhone(activeCustomer?.phone ?? '');
    setProfileAddress(activeCustomer?.default_address ?? '');
    setProfileCurrentPassword('');
    setProfileNewPassword('');
  }, [activeCustomer]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await loginCustomer(loginEmail, loginPassword);
    setSubmitting(false);
    setFormFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setLoginPassword('');
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await signUpCustomer({
      fullName: signUpName,
      email: signUpEmail,
      password: signUpPassword,
      phone: signUpPhone,
      defaultAddress: signUpAddress,
    });
    setSubmitting(false);
    setFormFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSignUpName('');
      setSignUpEmail('');
      setSignUpPhone('');
      setSignUpAddress('');
      setSignUpPassword('');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await updateCustomerProfile({
      fullName: profileName,
      phone: profilePhone,
      defaultAddress: profileAddress,
      currentPassword: profileCurrentPassword || undefined,
      newPassword: profileNewPassword || undefined,
    });
    setSubmitting(false);
    setFormFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setProfileCurrentPassword('');
      setProfileNewPassword('');
    }
  };

  const handleDeleteAccount = async () => {
    setSubmitting(true);
    const res = await deleteCustomerAccount();
    setSubmitting(false);
    setDeleteConfirmOpen(false);
    setFormFeedback({ ok: res.ok, text: res.message });
  };

  const deleteCheck = activeCustomer
    ? canDeleteCustomer(activeCustomer.customer_id, db.quotations, db.orders)
    : null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive">
            {t.auth.eyebrow}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {t.auth.title}
          </h1>
          <p className="text-sm text-ink-muted mt-1">{t.auth.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setScreen('CATALOG')}
            className="bg-cream hover:bg-cream-dark text-ink text-xs font-semibold px-4 py-2 rounded-full border border-cream-dark transition-colors"
          >
            {t.auth.backToCatalog}
          </button>
          {activeCustomer && (
            <button
              type="button"
              onClick={() => setScreen('CART')}
              className="bg-olive hover:bg-olive-hover text-white text-xs font-semibold px-4 py-2 rounded-full transition-colors"
            >
              {t.auth.viewOrders}
            </button>
          )}
        </div>
      </div>

      {formFeedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm font-medium border ${
            formFeedback.ok
              ? 'bg-olive-light border-olive/30 text-olive'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {formFeedback.text}
        </div>
      )}

      {!activeCustomer ? (
        /* Guest View: Only Sign In / Create Account */
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-cream-dark/80 shadow-card p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 bg-cream p-1 rounded-full mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('SIGN_IN');
                  setFormFeedback(null);
                }}
                className={`flex-1 py-2 px-4 rounded-full text-sm font-semibold transition-all inline-flex items-center justify-center gap-2 ${
                  authMode === 'SIGN_IN'
                    ? 'bg-olive text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                {t.auth.signInTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('SIGN_UP');
                  setFormFeedback(null);
                }}
                className={`flex-1 py-2 px-4 rounded-full text-sm font-semibold transition-all inline-flex items-center justify-center gap-2 ${
                  authMode === 'SIGN_UP'
                    ? 'bg-olive text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                {t.auth.createAccountTab}
              </button>
            </div>

            {authMode === 'SIGN_IN' ? (
              <form onSubmit={handleLogin} aria-labelledby="sign-in-heading" className="space-y-4">
                <h2 id="sign-in-heading" className="text-lg font-bold text-ink">
                  {t.auth.signInHeading}
                </h2>

                <div className="geppetto-field">
                  <label htmlFor="login-email" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.emailLabel} <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <span id="login-email-hint" className="block text-xs text-ink-muted mb-1.5">
                    {t.auth.emailHint}
                  </span>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    aria-describedby="login-email-hint"
                    data-error="login-email-error"
                    placeholder={t.auth.emailPlaceholder}
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                  <div id="login-email-error" className="field-error-msg">
                    {t.auth.emailError}
                  </div>
                </div>

                <div className="geppetto-field">
                  <label htmlFor="login-password" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.passwordLabel} <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showLoginPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      data-error="login-pw-error"
                      placeholder={t.auth.passwordPlaceholder}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl pl-4 pr-12 py-2.5 text-sm text-ink outline-none focus:border-olive"
                    />
                    <button
                      type="button"
                      aria-pressed={showLoginPw}
                      aria-label={showLoginPw ? t.auth.hidePassword : t.auth.showPassword}
                      onClick={() => setShowLoginPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div id="login-pw-error" className="field-error-msg">
                    {t.auth.passwordError}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold py-3 rounded-2xl transition-colors shadow-xs"
                >
                  {submitting ? t.common.saving : t.auth.signInBtn}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignUp} aria-labelledby="sign-up-heading" className="space-y-4">
                <h2 id="sign-up-heading" className="text-lg font-bold text-ink">
                  {t.auth.signUpHeading}
                </h2>

                <div className="geppetto-field">
                  <label htmlFor="signup-name" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.fullNameLabel} <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <input
                    id="signup-name"
                    name="full_name"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    data-error="signup-name-error"
                    value={signUpName}
                    onChange={(e) => setSignUpName(e.target.value)}
                    placeholder={t.auth.fullNamePlaceholder}
                    className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                  <div id="signup-name-error" className="field-error-msg">
                    {t.auth.fullNameError}
                  </div>
                </div>

                <div className="geppetto-field">
                  <label htmlFor="signup-email" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.emailLabel} <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <input
                    id="signup-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    data-error="signup-email-error"
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder={t.auth.emailPlaceholder}
                    className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                  <div id="signup-email-error" className="field-error-msg">
                    {t.auth.emailError}
                  </div>
                </div>

                <div className="geppetto-field">
                  <label htmlFor="signup-phone" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.phoneLabel}
                  </label>
                  <input
                    id="signup-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={signUpPhone}
                    onChange={(e) => setSignUpPhone(e.target.value)}
                    placeholder={t.auth.phonePlaceholder}
                    className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>

                <div className="geppetto-field">
                  <label htmlFor="signup-address" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.addressLabel}
                  </label>
                  <textarea
                    id="signup-address"
                    name="default_address"
                    rows={2}
                    autoComplete="street-address"
                    value={signUpAddress}
                    onChange={(e) => setSignUpAddress(e.target.value)}
                    placeholder={t.auth.addressPlaceholder}
                    className="w-full bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>

                <div className="geppetto-field">
                  <label htmlFor="signup-password" className="block text-xs font-bold text-ink mb-1">
                    {t.auth.passwordLabel} <span aria-hidden="true" className="text-rose-600">*</span>
                  </label>
                  <span id="signup-pw-rules" className="block text-xs text-ink-muted mb-1.5">
                    {t.auth.passwordRules}
                  </span>
                  <div className="relative">
                    <input
                      id="signup-password"
                      name="new-password"
                      type={showSignUpPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      enterKeyHint="done"
                      aria-describedby="signup-pw-rules"
                      data-error="signup-pw-error"
                      placeholder={t.auth.passwordPlaceholder}
                      value={signUpPassword}
                      onChange={(e) => setSignUpPassword(e.target.value)}
                      className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl pl-4 pr-12 py-2.5 text-sm text-ink outline-none focus:border-olive"
                    />
                    <button
                      type="button"
                      aria-pressed={showSignUpPw}
                      aria-label={showSignUpPw ? t.auth.hidePassword : t.auth.showPassword}
                      onClick={() => setShowSignUpPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink"
                    >
                      {showSignUpPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div id="signup-pw-error" className="field-error-msg">
                    {t.auth.passwordError}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold py-3 rounded-2xl transition-colors shadow-xs"
                >
                  {submitting ? t.common.saving : t.auth.createAccountBtn}
                </button>
              </form>
            )}
          </div>

          <div className="pt-4 border-t border-cream-dark text-xs text-ink-muted flex flex-wrap items-center justify-between gap-2">
            <span>{t.auth.staffPrompt}</span>
            <button
              type="button"
              onClick={() => setStaffLoginModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-bold text-olive hover:text-olive-hover underline"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {lang === 'tr' ? 'Atölye Personel Girişi' : 'Staff Login'}
            </button>
          </div>
        </div>
      ) : (
        /* Signed-In View: Only Profile & Account Management */
        <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-cream-dark/80 shadow-card p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3 pb-5 border-b border-cream-dark">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-olive-light text-olive flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-olive">
                  {t.profile.customerLabel} #{activeCustomer.customer_id}
                </span>
                <h2 className="text-xl font-bold text-ink">{activeCustomer.full_name}</h2>
                <p className="text-xs text-ink-muted">{activeCustomer.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-cream hover:bg-cream-dark text-ink transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              {t.profile.signOut}
            </button>
          </div>

          {/* Account Overview */}
          <div className="bg-canvas rounded-2xl p-4 border border-cream-dark/80 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">{t.profile.memberSince}:</span>
              <span className="font-semibold text-ink">
                {formatDateTime(activeCustomer.created_at, lang)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">{t.profile.quotationsCount}:</span>
              <span className="font-semibold text-olive">
                {deleteCheck?.linkedQuotationsCount ?? 0}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-ink-muted">{t.profile.ordersCount}:</span>
              <span className="font-semibold text-olive">
                {deleteCheck?.linkedOrdersCount ?? 0}
              </span>
            </div>
          </div>

          {/* Update Profile Form */}
          <form
            onSubmit={handleProfileSave}
            aria-labelledby="profile-edit-heading"
            className="space-y-4"
          >
            <h3 id="profile-edit-heading" className="text-sm font-bold text-ink">
              {t.profile.editHeading}
            </h3>

            <div className="geppetto-field">
              <label htmlFor="profile-fullname" className="block text-xs font-bold text-ink mb-1">
                {t.auth.fullNameLabel} <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="profile-fullname"
                name="full_name"
                type="text"
                required
                autoComplete="name"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="profile-phone" className="block text-xs font-bold text-ink mb-1">
                {t.auth.phoneLabel}
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder={t.auth.phonePlaceholder}
                className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="profile-address" className="block text-xs font-bold text-ink mb-1">
                {t.auth.addressLabel}
              </label>
              <textarea
                id="profile-address"
                name="default_address"
                rows={2}
                value={profileAddress}
                onChange={(e) => setProfileAddress(e.target.value)}
                placeholder={t.auth.addressPlaceholder}
                className="w-full bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="geppetto-field">
                <label
                  htmlFor="profile-current-password"
                  className="block text-xs font-bold text-ink mb-1"
                >
                  {t.profile.currentPasswordLabel}
                </label>
                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t.profile.currentPasswordPlaceholder}
                  value={profileCurrentPassword}
                  onChange={(e) => setProfileCurrentPassword(e.target.value)}
                  className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                />
              </div>

              <div className="geppetto-field">
                <label
                  htmlFor="profile-password"
                  className="block text-xs font-bold text-ink mb-1"
                >
                  {t.profile.newPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    id="profile-password"
                    name="new_password"
                    type={showProfilePw ? 'text' : 'password'}
                    minLength={6}
                    autoComplete="new-password"
                    placeholder={t.profile.newPasswordPlaceholder}
                    value={profileNewPassword}
                    onChange={(e) => setProfileNewPassword(e.target.value)}
                    className="w-full min-h-[46px] bg-canvas border border-cream-dark rounded-2xl pl-4 pr-11 py-2.5 text-sm text-ink outline-none focus:border-olive"
                  />
                  <button
                    type="button"
                    aria-pressed={showProfilePw}
                    aria-label={showProfilePw ? t.auth.hidePassword : t.auth.showPassword}
                    onClick={() => setShowProfilePw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink"
                  >
                    {showProfilePw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-sm font-semibold px-6 py-3 rounded-2xl transition-colors"
            >
              {submitting ? t.common.saving : t.profile.saveChanges}
            </button>
          </form>

          {/* Delete Account Section */}
          <div className="pt-5 border-t border-cream-dark">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-wood-warm" aria-hidden="true" />
                  {t.profile.deleteHeading}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  {deleteCheck && !deleteCheck.allowed
                    ? t.profile.deleteBlockedDesc
                    : t.profile.deleteDesc}
                </p>
              </div>

              {deleteCheck && !deleteCheck.allowed ? (
                <LockedTooltipButton
                  label={t.profile.deleteBtn}
                  reason={t.profile.deleteBlockedDesc}
                  onAttempt={() => showToast(t.profile.deleteBlockedDesc, 'error')}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(true)}
                  className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  {t.profile.deleteBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title={t.profile.deleteConfirmTitle}
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-5 bg-white">
          <p className="text-sm text-ink-muted leading-relaxed">{t.profile.deleteConfirmBody}</p>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-cream hover:bg-cream-dark text-ink text-sm font-semibold"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDeleteAccount()}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {t.profile.deleteConfirmBtn}
            </button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
};
