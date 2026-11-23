import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { I18nProvider } from '../i18n/I18nContext';
import { Screen1AuthProfile } from '../screens/Screen1AuthProfile';
import { Screen2CatalogCustomizer } from '../screens/Screen2CatalogCustomizer';
import { Screen3Cart } from '../screens/Screen3Cart';
import { Screen8StaffPortal } from '../screens/Screen8StaffPortal';
import { GeppettoProvider } from '../store/GeppettoContext';

describe('Geppetto Production Storefront & Bilingual SSR Smoke Tests', () => {
  it('renders <App /> cleanly in Turkish (default) with zero demo accounts or role switchers', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('GEPPETTO');
    expect(html).toContain('Özel Tasarım Ahşap Mobilya');
    expect(html).toContain('EL İŞÇİLİĞİ ÖZEL TASARIM AHŞAP MOBİLYA');
    expect(html).toContain('Doğal Meşe Yemek Masası');
    expect(html).toContain('TR');
    expect(html).toContain('EN');
    expect(html).toContain('Sepetim');
    expect(html).toContain('Giriş Yap');

    // All demo artifacts must be gone
    expect(html).not.toContain('elena.vance@geppetto.demo');
    expect(html).not.toContain('geppetto123');
    expect(html).not.toContain('demo-role-switcher');
    expect(html).not.toContain('Reset Demo Data');
  });

  it('renders core screens cleanly in both Turkish and English', () => {
    const renderTr = (node: React.ReactNode) =>
      renderToStaticMarkup(
        <I18nProvider initialLang="tr">
          <GeppettoProvider>{node}</GeppettoProvider>
        </I18nProvider>
      );

    const renderEn = (node: React.ReactNode) =>
      renderToStaticMarkup(
        <I18nProvider initialLang="en">
          <GeppettoProvider>{node}</GeppettoProvider>
        </I18nProvider>
      );

    const s1Tr = renderTr(<Screen1AuthProfile />);
    expect(s1Tr).toContain('Giriş Yap ve Hesap Yönetimi');
    expect(s1Tr).toContain('Hesabınıza Giriş Yapın');
    expect(s1Tr).not.toContain('Dil Ayarları');
    expect(s1Tr).not.toContain('Profil Bilgilerini Güncelle');
    expect(s1Tr).not.toContain('elena.vance');

    const s1En = renderEn(<Screen1AuthProfile />);
    expect(s1En).toContain('Sign In &amp; Customer Profile');
    expect(s1En).toContain('Sign In to Your Account');
    expect(s1En).not.toContain('Language Preferences');

    const s2En = renderEn(<Screen2CatalogCustomizer />);
    expect(s2En).toContain('Natural Oak Dining Table');
    expect(s2En).toContain('Bespoke Furniture Catalog');

    const s3Tr = renderTr(<Screen3Cart />);
    expect(s3Tr).toContain('Sepetinizi Görüntülemek İçin Giriş Yapın');

    const s3En = renderEn(<Screen3Cart />);
    expect(s3En).toContain('Sign In to Access Your Cart');

    const s8Tr = renderTr(<Screen8StaffPortal />);
    expect(s8Tr).toContain('Geppetto Yönetim Paneli');

    const s8En = renderEn(<Screen8StaffPortal />);
    expect(s8En).toContain('Geppetto Staff Portal');
  });
});
