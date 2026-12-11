import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';

interface AnalyticsPayload {
  ok: boolean;
  queries: {
    q1: Array<{
      customer_id: number;
      full_name: string;
      order_count: number;
      quoted_order_value: number;
      amount_paid: number;
      outstanding_balance: number;
    }>;
    q2: Array<{
      product_id: number;
      product_name: string;
      order_count: number;
      average_order_value: number | null;
      non_cancelled_order_value: number;
    }>;
    q3: Array<{
      sales_month: string;
      orders_created: number;
      quotation_value: number;
      previous_month_value: number | null;
      month_over_month_pct: number | null;
    }>;
    q4: Array<{
      customer_id: number;
      full_name: string;
      order_count: number;
      lifetime_order_value: number;
      value_rank: number;
    }>;
    q5: Array<{
      material_id: number;
      name: string;
      unit: string;
      stock_qty: number;
      restock_qty: number | null;
      restock_date: string | null;
      stock_status: string;
    }>;
    q6: Array<{
      order_id: number;
      status: string;
      customer: string;
      product: string;
      total_price: number;
      paid_amount: number;
      refunded_amount: number;
      outstanding_balance: number;
      payment_coverage_pct: number;
    }>;
    q7: Array<{
      product_name: string;
      option_group: string;
      option_value: string;
      times_selected: number;
      total_customization_value: number;
    }>;
    q8: Array<{
      order_id: number;
      customer_id: number;
      accepted_at: string;
      deposit_due_at: string;
      total_price: number;
      deposit_paid: number;
      required_deposit: number;
      deposit_shortfall: number;
    }>;
    q9: Array<{
      order_id: number;
      from_status: string | null;
      to_status: string;
      changed_at: string;
      transition_number: number;
    }>;
  };
}

type QueryKey = 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7' | 'q8' | 'q9';

export const AnalyticsPanel: React.FC = () => {
  const { lang, translateMaterial, translateProduct, translateStatus, translateUnit } = useI18n();
  const isTr = lang === 'tr';

  const [data, setData] = useState<AnalyticsPayload['queries'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeQuery, setActiveQuery] = useState<QueryKey>('q1');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest<AnalyticsPayload>('/api/analytics');
    if (res.ok && res.data?.queries) {
      setData(res.data.queries);
    } else {
      setError(res.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const queryTabs: { key: QueryKey; label: string }[] = [
    { key: 'q1', label: isTr ? 'Q1 Müşteri Bakiyesi' : 'Q1 Customer Value' },
    { key: 'q2', label: isTr ? 'Q2 Ürün Performansı' : 'Q2 Product Perf' },
    { key: 'q3', label: isTr ? 'Q3 Aylık Trend (LAG)' : 'Q3 Monthly Trend' },
    { key: 'q4', label: isTr ? 'Q4 Müşteri Sıralaması' : 'Q4 Value Rank' },
    { key: 'q5', label: isTr ? 'Q5 Stok Durumu' : 'Q5 Material Stock' },
    { key: 'q6', label: isTr ? 'Q6 Ödeme Kapsamı' : 'Q6 Order Coverage' },
    { key: 'q7', label: isTr ? 'Q7 Opsiyon Karması' : 'Q7 Option Mix' },
    { key: 'q8', label: isTr ? 'Q8 Geciken Kaporalar' : 'Q8 Overdue Deposits' },
    { key: 'q9', label: isTr ? 'Q9 Durum Geçmişi' : 'Q9 Status Audit' },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            {isTr ? 'Canlı MySQL 8.0 Sorguları (03_business_queries.sql)' : 'Live MySQL 8.0 Queries'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {isTr ? 'Atölye İş Zekası ve Raporlar' : 'Workshop Business Intelligence'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void fetchAnalytics()}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          {isTr ? 'Veritabanından Yenile' : 'Refresh from MySQL'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {queryTabs.map((qt) => (
          <button
            key={qt.key}
            type="button"
            onClick={() => setActiveQuery(qt.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              activeQuery === qt.key
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {qt.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-sm font-medium">
          {error}
        </div>
      )}

      {data && (
        <div className="bg-white rounded-3xl border border-cream-dark shadow-card overflow-x-auto p-5">
          {activeQuery === 'q1' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Müşteri' : 'Customer'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş' : 'Orders'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Teklif Tutarı' : 'Quoted Value'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Ödenen' : 'Paid'}</th>
                  <th className="py-2.5">{isTr ? 'Kalan Bakiye' : 'Outstanding'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q1.map((r) => (
                  <tr key={r.customer_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono">#{r.customer_id}</td>
                    <td className="py-2.5 pr-4 font-semibold text-ink">{r.full_name}</td>
                    <td className="py-2.5 pr-4">{r.order_count}</td>
                    <td className="py-2.5 pr-4 font-semibold">{formatCurrency(r.quoted_order_value, lang)}</td>
                    <td className="py-2.5 pr-4 text-olive font-bold">{formatCurrency(r.amount_paid, lang)}</td>
                    <td className="py-2.5 text-amber-800 font-bold">{formatCurrency(r.outstanding_balance, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q2' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Ürün' : 'Product'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş Adedi' : 'Orders'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Ortalama Tutar' : 'Avg Value'}</th>
                  <th className="py-2.5">{isTr ? 'Aktif Ciro' : 'Non-Cancelled Value'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q2.map((r) => (
                  <tr key={r.product_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono">#{r.product_id}</td>
                    <td className="py-2.5 pr-4 font-semibold text-ink">
                      {translateProduct({
                        product_id: r.product_id,
                        name: r.product_name,
                        base_price: 0,
                        category: 'Living Room',
                        description: '',
                        svgType: 'bespoke-console',
                        default_delivery_fee: 0,
                        badge: '',
                      }).name}
                    </td>
                    <td className="py-2.5 pr-4">{r.order_count}</td>
                    <td className="py-2.5 pr-4">
                      {r.average_order_value !== null ? formatCurrency(r.average_order_value, lang) : '—'}
                    </td>
                    <td className="py-2.5 font-bold text-olive">{formatCurrency(r.non_cancelled_order_value, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q3' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">{isTr ? 'Ay' : 'Month'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş' : 'Orders'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Teklif Hacmi' : 'Quotation Value'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Önceki Ay' : 'Prev Month'}</th>
                  <th className="py-2.5">{isTr ? 'Aylık Değişim %' : 'MoM %'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q3.map((r) => (
                  <tr key={r.sales_month} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono font-bold">{r.sales_month}</td>
                    <td className="py-2.5 pr-4">{r.orders_created}</td>
                    <td className="py-2.5 pr-4 font-semibold">{formatCurrency(r.quotation_value, lang)}</td>
                    <td className="py-2.5 pr-4 text-ink-muted">
                      {r.previous_month_value !== null ? formatCurrency(r.previous_month_value, lang) : '—'}
                    </td>
                    <td className="py-2.5 font-bold">
                      {r.month_over_month_pct !== null ? `${r.month_over_month_pct}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q4' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">{isTr ? 'Sıra' : 'Rank'}</th>
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Müşteri' : 'Customer'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş' : 'Orders'}</th>
                  <th className="py-2.5">{isTr ? 'Toplam Sipariş Değeri' : 'Lifetime Value'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q4.map((r) => (
                  <tr key={r.customer_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono font-bold text-olive">#{r.value_rank}</td>
                    <td className="py-2.5 pr-4 font-mono">#{r.customer_id}</td>
                    <td className="py-2.5 pr-4 font-semibold">{r.full_name}</td>
                    <td className="py-2.5 pr-4">{r.order_count}</td>
                    <td className="py-2.5 font-bold">{formatCurrency(r.lifetime_order_value, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q5' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Malzeme' : 'Material'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Mevcut Stok' : 'Stock Qty'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Planlı İkmal' : 'Restock Qty'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'İkmal Tarihi' : 'Restock Date'}</th>
                  <th className="py-2.5">{isTr ? 'Durum' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q5.map((r) => (
                  <tr key={r.material_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono">#{r.material_id}</td>
                    <td className="py-2.5 pr-4 font-semibold">{translateMaterial(r.name)}</td>
                    <td className="py-2.5 pr-4 font-bold">
                      {r.stock_qty} {translateUnit(r.unit)}
                    </td>
                    <td className="py-2.5 pr-4">{r.restock_qty ?? '—'}</td>
                    <td className="py-2.5 pr-4">{r.restock_date ? formatDate(r.restock_date, lang) : '—'}</td>
                    <td className="py-2.5 font-bold text-xs">{r.stock_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q6' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Durum' : 'Status'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Müşteri' : 'Customer'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Ürün' : 'Product'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Toplam' : 'Total'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Ödenen' : 'Paid'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Kalan' : 'Balance'}</th>
                  <th className="py-2.5">{isTr ? 'Kapsam %' : 'Coverage %'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q6.map((r) => (
                  <tr key={r.order_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono font-bold">#{r.order_id}</td>
                    <td className="py-2.5 pr-4 text-xs font-semibold">
                      {translateStatus(r.status as never)}
                    </td>
                    <td className="py-2.5 pr-4">{r.customer}</td>
                    <td className="py-2.5 pr-4">{r.product}</td>
                    <td className="py-2.5 pr-4">{formatCurrency(r.total_price, lang)}</td>
                    <td className="py-2.5 pr-4 text-olive font-bold">{formatCurrency(r.paid_amount, lang)}</td>
                    <td className="py-2.5 pr-4 text-amber-800">{formatCurrency(r.outstanding_balance, lang)}</td>
                    <td className="py-2.5 font-bold">{r.payment_coverage_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q7' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">{isTr ? 'Ürün' : 'Product'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Grup' : 'Group'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Değer' : 'Value'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Seçim' : 'Selected'}</th>
                  <th className="py-2.5">{isTr ? 'Toplam Katkı' : 'Total Value'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q7.map((r, idx) => (
                  <tr key={`${r.product_name}-${r.option_group}-${r.option_value}-${idx}`} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-semibold">{r.product_name}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{r.option_group}</td>
                    <td className="py-2.5 pr-4">{r.option_value}</td>
                    <td className="py-2.5 pr-4">{r.times_selected}</td>
                    <td className="py-2.5 font-bold text-olive">{formatCurrency(r.total_customization_value, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q8' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş' : 'Order'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Müşteri' : 'Customer'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Son Kapora Tarihi' : 'Deposit Due'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Toplam' : 'Total'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Gerekli %30' : 'Required 30%'}</th>
                  <th className="py-2.5">{isTr ? 'Eksik Kapora' : 'Shortfall'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q8.map((r) => (
                  <tr key={r.order_id} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono font-bold">#{r.order_id}</td>
                    <td className="py-2.5 pr-4 font-mono">#{r.customer_id}</td>
                    <td className="py-2.5 pr-4 text-rose-700 font-semibold">{formatDateTime(r.deposit_due_at, lang)}</td>
                    <td className="py-2.5 pr-4">{formatCurrency(r.total_price, lang)}</td>
                    <td className="py-2.5 pr-4 font-bold">{formatCurrency(r.required_deposit, lang)}</td>
                    <td className="py-2.5 text-rose-700 font-extrabold">{formatCurrency(r.deposit_shortfall, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeQuery === 'q9' && (
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-cream-dark text-ink-muted">
                  <th className="py-2.5 pr-4">{isTr ? 'Sipariş' : 'Order'}</th>
                  <th className="py-2.5 pr-4">#</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Önceki Durum' : 'From'}</th>
                  <th className="py-2.5 pr-4">{isTr ? 'Yeni Durum' : 'To'}</th>
                  <th className="py-2.5">{isTr ? 'Zaman' : 'Changed At'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-dark/50">
                {data.q9.map((r, idx) => (
                  <tr key={`${r.order_id}-${r.transition_number}-${idx}`} className="hover:bg-canvas/60">
                    <td className="py-2.5 pr-4 font-mono font-bold">#{r.order_id}</td>
                    <td className="py-2.5 pr-4 font-mono">{r.transition_number}</td>
                    <td className="py-2.5 pr-4 text-ink-muted">{r.from_status ?? '—'}</td>
                    <td className="py-2.5 pr-4 font-bold text-olive">{translateStatus(r.to_status as never)}</td>
                    <td className="py-2.5 text-xs text-ink-muted">{formatDateTime(r.changed_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
};
