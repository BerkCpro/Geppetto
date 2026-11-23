import React, { useState } from 'react';
import { Boxes, ClipboardCheck, DollarSign, Hammer, KeyRound, ShieldCheck } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { useI18n } from '../../i18n/I18nContext';
import { useGeppetto } from '../../store/GeppettoContext';
import { StaffRole } from '../../types/schema';

type DemoStaffRole = Exclude<StaffRole, 'ADMIN'>;

export const StaffLoginModal: React.FC = () => {
  const { lang } = useI18n();
  const { staffLoginModalOpen, setStaffLoginModalOpen, quickLoginStaff } = useGeppetto();

  const [selectedRole, setSelectedRole] = useState<DemoStaffRole>('PRODUCTION_MANAGER');
  const [accessCode, setAccessCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isTr = lang === 'tr';

  const quickRoles: {
    role: DemoStaffRole;
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      role: 'PRODUCTION_MANAGER',
      title: isTr ? 'Üretim Yöneticisi' : 'Production Manager',
      desc: isTr
        ? 'Üretime alma, sevkiyat ve teslimat onaylarını açar'
        : 'Unlocks production workflow, dispatch & delivery',
      icon: Hammer,
    },
    {
      role: 'QUALITY_INSPECTOR',
      title: isTr ? 'Kalite Kontrol' : 'Quality Inspector',
      desc: isTr
        ? 'Kalite kontrol (GEÇTİ / KALDI) raporlarını açar'
        : 'Unlocks submitting QualityInspections (PASS / FAIL)',
      icon: ClipboardCheck,
    },
    {
      role: 'ACCOUNTANT',
      title: isTr ? 'Muhasebe' : 'Accountant',
      desc: isTr
        ? 'İade ödemeleri ve tasarım revizyonlarını açar'
        : 'Unlocks issuing refunds & revised quotations',
      icon: DollarSign,
    },
    {
      role: 'WAREHOUSE_OFFICER',
      title: isTr ? 'Depo Sorumlusu' : 'Warehouse Officer',
      desc: isTr
        ? 'Malzeme stokları ve ürün reçetesi (BOM) yönetimini açar'
        : 'Unlocks updating Materials stock & ProductMaterials BOM',
      icon: Boxes,
    },
  ];

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    const res = await quickLoginStaff(selectedRole, accessCode.trim());
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message);
    } else {
      setAccessCode('');
    }
  };

  const handleQuickLogin = async (role: DemoStaffRole) => {
    setErrorMsg(null);
    setBusy(true);
    const res = await quickLoginStaff(role);
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message);
    }
  };

  return (
    <ModalDialog
      open={staffLoginModalOpen}
      onClose={() => setStaffLoginModalOpen(false)}
      title={isTr ? 'Atölye Personel Girişi' : 'Workshop Staff Login'}
      badge={isTr ? 'Yetkili Giriş' : 'Staff Access'}
      maxWidthClass="max-w-xl"
    >
      <div className="p-6 space-y-6 bg-white">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        {/* Access Code Login Form */}
        <form onSubmit={(e) => void handleCodeSubmit(e)} className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <KeyRound className="w-4 h-4 text-olive" aria-hidden="true" />
            <span>
              {isTr
                ? 'Personel Erişim Kodu ile Giriş'
                : 'Sign In with Staff Access Code'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="staff-modal-role" className="block text-xs font-bold text-ink mb-1">
                {isTr ? 'Atölye Rolü' : 'Workshop Role'}
              </label>
              <select
                id="staff-modal-role"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as DemoStaffRole)}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
              >
                {quickRoles.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="staff-modal-code" className="block text-xs font-bold text-ink mb-1">
                {isTr ? 'Erişim Kodu' : 'Access Code'}
              </label>
              <input
                id="staff-modal-code"
                type="password"
                required
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="geppetto2026"
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors"
          >
            {isTr ? 'Atölye Paneline Giriş Yap' : 'Sign In to Workshop Panel'}
          </button>
        </form>

        {/* Quick Demo Staff Login Buttons */}
        <div className="pt-5 border-t border-cream-dark space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-olive flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {isTr ? 'Hızlı Personel Girişi (Sunum / Test)' : 'Quick Staff Login'}
            </span>
            <span className="text-[11px] font-mono text-ink-muted bg-cream px-2 py-0.5 rounded">
              geppetto2026
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quickRoles.map(({ role, title, desc, icon: Icon }) => (
              <button
                key={role}
                type="button"
                disabled={busy}
                onClick={() => void handleQuickLogin(role)}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-canvas hover:bg-olive-light/60 border border-cream-dark hover:border-olive/40 text-left transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-olive-light text-olive flex items-center justify-center shrink-0 group-hover:bg-olive group-hover:text-white transition-colors">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink group-hover:text-olive">{title}</p>
                  <p className="text-[11px] text-ink-muted leading-snug mt-0.5">{desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
};
