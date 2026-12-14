import React, { useState } from 'react';
import {
  ArrowRight,
  Boxes,
  DollarSign,
  Eye,
  EyeOff,
  Globe,
  Hammer,
  KeyRound,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { LockedTooltipButton } from '../components/ui/LockedTooltipButton';
import { ResponsiveTable } from '../components/ui/ResponsiveTable';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import { AppScreen, Language, STAFF_ROLES, StaffRole } from '../types/schema';
import { formatDateTime } from '../utils/format';

export const Screen8StaffPortal: React.FC = () => {
  const { lang, setLang, t, translateRole } = useI18n();
  const {
    db,
    setupRequired,
    activeStaff,
    setupInitialAdmin,
    loginStaff,
    createStaffUser,
    deleteStaffUser,
    setScreen,
    showToast,
  } = useGeppetto();

  // Initial Store Owner setup form
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  // Staff Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Add Staff form (Admin only)
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('ACCOUNTANT');

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupPassword !== setupConfirm) {
      setFeedback({ ok: false, text: t.staffPortal.confirmPasswordError });
      return;
    }
    setSubmitting(true);
    const res = await setupInitialAdmin({
      fullName: setupName,
      email: setupEmail,
      password: setupPassword,
    });
    setSubmitting(false);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSetupName('');
      setSetupEmail('');
      setSetupPassword('');
      setSetupConfirm('');
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await loginStaff(loginEmail, loginPassword);
    setSubmitting(false);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setLoginPassword('');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createStaffUser({
      fullName: newStaffName,
      email: newStaffEmail,
      password: newStaffPassword,
      role: newStaffRole,
    });
    setSubmitting(false);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
    }
  };

  const handleDeleteStaff = async (staffId: number) => {
    setSubmitting(true);
    const res = await deleteStaffUser(staffId);
    setSubmitting(false);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleLanguageSwitch = (next: Language) => {
    if (next === lang) return;
    setLang(next);
    showToast(
      next === 'tr' ? 'Dil Türkçe olarak değiştirildi.' : 'Language switched to English.',
      'info'
    );
  };

  const staffUsers = db.staffUsers ?? [];
  const adminCount = staffUsers.filter((s) => s.role === 'ADMIN').length;

  const getDashboardForRole = (role: StaffRole): AppScreen => {
    switch (role) {
      case 'ACCOUNTANT':
        return 'ACCOUNTANT';
      case 'PRODUCTION_MANAGER':
      case 'QUALITY_INSPECTOR':
        return 'PRODUCTION_QC';
      case 'WAREHOUSE_OFFICER':
        return 'WAREHOUSE_ADMIN';
      case 'ADMIN':
      default:
        return 'STAFF_PORTAL';
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive">
            {t.staffPortal.eyebrow}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {t.staffPortal.title}
          </h1>
          <p className="text-sm text-ink-muted mt-1">{t.staffPortal.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setScreen('CATALOG')}
          className="self-start md:self-auto inline-flex items-center gap-1.5 bg-cream hover:bg-cream-dark text-ink text-xs font-semibold px-4 py-2.5 rounded-full border border-cream-dark transition-colors"
        >
          <Store className="w-4 h-4 text-olive" aria-hidden="true" />
          {t.staffPortal.backToStore}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm font-medium border ${
            feedback.ok
              ? 'bg-olive-light border-olive/30 text-olive'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Case 1: Initial Store Owner Setup */}
      {!activeStaff && setupRequired && (
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-cream-dark shadow-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-olive-light text-olive flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-olive-light text-olive px-2.5 py-0.5 rounded-full">
                  {t.staffPortal.setupBadge}
                </span>
                <h2 className="text-xl font-bold text-ink mt-1">{t.staffPortal.setupTitle}</h2>
              </div>
            </div>
          </div>

          <p className="text-sm text-ink-muted leading-relaxed">{t.staffPortal.setupDesc}</p>

          <form onSubmit={(e) => void handleSetupAdmin(e)} className="space-y-4">
            <div className="geppetto-field">
              <label htmlFor="setup-name" className="block text-xs font-bold text-ink mb-1">
                {t.staffPortal.staffNameLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="setup-name"
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder={t.staffPortal.staffNamePlaceholder}
                className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="setup-email" className="block text-xs font-bold text-ink mb-1">
                {t.staffPortal.staffEmailLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="setup-email"
                type="email"
                required
                value={setupEmail}
                onChange={(e) => setSetupEmail(e.target.value)}
                placeholder={t.staffPortal.staffEmailPlaceholder}
                className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="geppetto-field">
                <label htmlFor="setup-pw" className="block text-xs font-bold text-ink mb-1">
                  {t.auth.passwordLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="setup-pw"
                  type="password"
                  required
                  minLength={6}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                />
              </div>

              <div className="geppetto-field">
                <label htmlFor="setup-pw2" className="block text-xs font-bold text-ink mb-1">
                  {t.staffPortal.confirmPasswordLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="setup-pw2"
                  type="password"
                  required
                  minLength={6}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
            </div>

            <p className="text-xs text-ink-muted bg-cream/70 border border-cream-dark rounded-xl px-3.5 py-2.5">
              {t.staffPortal.setupSecurityNote}
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold py-3 rounded-2xl transition-colors"
            >
              {submitting ? t.common.saving : t.staffPortal.setupBtn}
            </button>
          </form>
        </div>
      )}

      {/* Case 2: Staff Sign In */}
      {!activeStaff && !setupRequired && (
        <div className="max-w-lg mx-auto bg-white rounded-3xl border border-cream-dark shadow-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-olive-light text-olive flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink">{t.staffPortal.loginTitle}</h2>
              <p className="text-xs text-ink-muted">{t.staffPortal.loginDesc}</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleStaffLogin(e)} className="space-y-4">
            <div className="geppetto-field">
              <label htmlFor="staff-login-email" className="block text-xs font-bold text-ink mb-1">
                {t.staffPortal.staffEmailLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="staff-login-email"
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={t.staffPortal.staffEmailPlaceholder}
                className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl px-4 py-2.5 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="staff-login-pw" className="block text-xs font-bold text-ink mb-1">
                {t.auth.passwordLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="staff-login-pw"
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[48px] bg-canvas border border-cream-dark rounded-2xl pl-4 pr-12 py-2.5 text-sm text-ink outline-none focus:border-olive"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold py-3 rounded-2xl transition-colors"
            >
              {submitting ? t.common.saving : t.staffPortal.loginBtn}
            </button>
          </form>
        </div>
      )}

      {/* Case 3: Non-Admin Staff Welcome */}
      {activeStaff && activeStaff.role !== 'ADMIN' && (
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-cream-dark shadow-card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-olive-light text-olive flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-ink">{activeStaff.full_name}</h2>
          <p className="text-sm text-ink-muted">
            {t.staffPortal.roleWelcome}{' '}
            <strong className="text-olive">{translateRole(activeStaff.role)}</strong>
          </p>
          <button
            type="button"
            onClick={() => setScreen(getDashboardForRole(activeStaff.role))}
            className="inline-flex items-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold text-sm px-6 py-3 rounded-2xl transition-colors"
          >
            {t.staffPortal.goToDashboard}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Case 4: Store Owner / Admin Control Center */}
      {activeStaff && activeStaff.role === 'ADMIN' && (
        <div className="space-y-8">
          {/* Quick Access Cards */}
          <div className="bg-white rounded-3xl border border-cream-dark shadow-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-ink">{t.staffPortal.adminHubTitle}</h2>
                <p className="text-xs text-ink-muted">{t.staffPortal.adminHubDesc}</p>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-olive" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => handleLanguageSwitch('tr')}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    lang === 'tr'
                      ? 'bg-olive text-white border-olive'
                      : 'bg-cream text-ink border-cream-dark'
                  }`}
                >
                  {t.language.turkish}
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageSwitch('en')}
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    lang === 'en'
                      ? 'bg-olive text-white border-olive'
                      : 'bg-cream text-ink border-cream-dark'
                  }`}
                >
                  {t.language.english}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {(
                [
                  {
                    screen: 'ACCOUNTANT',
                    label: t.nav.finance,
                    icon: DollarSign,
                    count: db.quotations.length,
                  },
                  {
                    screen: 'PRODUCTION_QC',
                    label: t.nav.production,
                    icon: Hammer,
                    count: db.orders.length,
                  },
                  {
                    screen: 'WAREHOUSE_ADMIN',
                    label: t.nav.warehouse,
                    icon: Boxes,
                    count: db.products.length,
                  },
                  {
                    screen: 'CATALOG',
                    label: t.nav.storefront,
                    icon: Store,
                    count: db.customers.length,
                  },
                ] as {
                  screen: AppScreen;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                  count: number;
                }[]
              ).map(({ screen, label, icon: Icon }) => (
                <button
                  key={screen}
                  type="button"
                  onClick={() => setScreen(screen)}
                  className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-canvas hover:bg-olive-light/50 border border-cream-dark hover:border-olive/40 transition-all text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-olive-light text-olive flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-bold text-ink group-hover:text-olive">
                      {label}
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-olive" />
                </button>
              ))}
            </div>
          </div>

          {/* Staff Accounts Management */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <Users className="w-4 h-4 text-olive" aria-hidden="true" />
                {t.staffPortal.staffListTitle} ({staffUsers.length})
              </h2>
              <ResponsiveTable
                caption={t.staffPortal.staffListTitle}
                captionId="admin-staff-caption"
                headers={[
                  t.staffPortal.colName,
                  t.staffPortal.colEmail,
                  t.staffPortal.colRole,
                  t.staffPortal.colJoined,
                  t.staffPortal.colAction,
                ]}
                isEmpty={staffUsers.length === 0}
                emptyMessage={t.staffPortal.noStaffYet}
              >
                {staffUsers.map((st) => {
                  const isSelf = st.staff_id === activeStaff.staff_id;
                  const isLastAdmin = st.role === 'ADMIN' && adminCount <= 1;
                  const blocked = isSelf || isLastAdmin;
                  const reason = isSelf
                    ? t.errors.CANNOT_DELETE_SELF
                    : t.errors.LAST_ADMIN_REQUIRED;

                  return (
                    <tr key={st.staff_id} className="hover:bg-canvas/70">
                      <th scope="row" className="px-4 py-3 font-bold text-ink">
                        {st.full_name}
                      </th>
                      <td data-label={t.staffPortal.colEmail} className="px-4 py-3 text-xs text-ink-muted">
                        {st.email}
                      </td>
                      <td data-label={t.staffPortal.colRole} className="px-4 py-3">
                        <span className="bg-olive-light text-olive text-[11px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap">
                          {translateRole(st.role)}
                        </span>
                      </td>
                      <td data-label={t.staffPortal.colJoined} className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTime(st.created_at, lang)}
                      </td>
                      <td data-label={t.staffPortal.colAction} className="px-4 py-3">
                        {blocked ? (
                          <LockedTooltipButton
                            label={t.staffPortal.removeStaffBtn}
                            reason={reason}
                            onAttempt={() => showToast(reason, 'error')}
                            variant="neutral"
                          />
                        ) : (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleDeleteStaff(st.staff_id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {t.staffPortal.removeStaffBtn}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </ResponsiveTable>
            </div>

            <form
              onSubmit={(e) => void handleCreateStaff(e)}
              className="lg:col-span-5 bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4 self-start"
            >
              <h2 className="text-base font-bold text-ink flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-olive" aria-hidden="true" />
                {t.staffPortal.addStaffTitle}
              </h2>

              <div className="geppetto-field">
                <label htmlFor="new-staff-name" className="block text-xs font-bold text-ink mb-1">
                  {t.staffPortal.staffNameLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="new-staff-name"
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder={t.staffPortal.staffNamePlaceholder}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>

              <div className="geppetto-field">
                <label htmlFor="new-staff-email" className="block text-xs font-bold text-ink mb-1">
                  {t.staffPortal.staffEmailLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="new-staff-email"
                  type="email"
                  required
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder={t.staffPortal.staffEmailPlaceholder}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>

              <div className="geppetto-field">
                <label htmlFor="new-staff-pw" className="block text-xs font-bold text-ink mb-1">
                  {t.staffPortal.staffPasswordLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="new-staff-pw"
                  type="password"
                  required
                  minLength={6}
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>

              <div className="geppetto-field">
                <label htmlFor="new-staff-role" className="block text-xs font-bold text-ink mb-1">
                  {t.staffPortal.staffRoleLabel}
                </label>
                <select
                  id="new-staff-role"
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {translateRole(r)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
              >
                {submitting ? t.common.saving : t.staffPortal.createStaffBtn}
              </button>
            </form>
          </div>

          {/* Registered Customers Summary */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-ink">
              {t.staffPortal.customersListTitle} ({db.customers.length})
            </h2>
            <ResponsiveTable
              caption={t.staffPortal.customersListTitle}
              captionId="admin-customers-caption"
              headers={[
                t.staffPortal.colName,
                t.staffPortal.colEmail,
                t.staffPortal.colPhone,
                t.staffPortal.colJoined,
                t.staffPortal.colQuotesOrders,
              ]}
              isEmpty={db.customers.length === 0}
              emptyMessage={t.staffPortal.noCustomersYet}
            >
              {db.customers.map((c) => {
                const qCount = db.quotations.filter((q) => q.customer_id === c.customer_id).length;
                const oCount = db.orders.filter((o) => o.customer_id === c.customer_id).length;
                return (
                  <tr key={c.customer_id} className="hover:bg-canvas/70">
                    <th scope="row" className="px-4 py-3 font-bold text-ink">
                      {c.full_name}
                    </th>
                    <td data-label={t.staffPortal.colEmail} className="px-4 py-3 text-xs text-ink-muted">
                      {c.email}
                    </td>
                    <td data-label={t.staffPortal.colPhone} className="px-4 py-3 text-xs text-ink-muted">
                      {c.phone || '—'}
                    </td>
                    <td data-label={t.staffPortal.colJoined} className="px-4 py-3 text-xs text-ink-muted whitespace-nowrap">
                      {formatDateTime(c.created_at, lang)}
                    </td>
                    <td data-label={t.staffPortal.colQuotesOrders} className="px-4 py-3 text-xs font-semibold text-olive">
                      {qCount} / {oCount}
                    </td>
                  </tr>
                );
              })}
            </ResponsiveTable>
          </div>
        </div>
      )}
    </section>
  );
};
