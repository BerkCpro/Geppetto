import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  DollarSign,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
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
  summary?: {
    orderCount: number;
    totalQuotedValue: number;
    totalPaidAmount: number;
    totalRefundedAmount: number;
    totalOutstandingBalance: number;
    overdueCount: number;
    overdueShortfall: number;
    materialCount: number;
    outOfStockCount: number;
    reorderCount: number;
    totalStockUnits: number;
  };
  kvkk?: {
    customersMasked: Array<{
      customer_id: number;
      full_name_masked: string;
      email_masked: string;
    }>;
    ordersMasked: Array<{
      order_id: number;
      status: string;
      delivery_address_masked: string;
    }>;
  };
}

type QueryKey = 'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7' | 'q8' | 'q9' | 'kvkk';

export const AnalyticsPanel: React.FC = () => {
  const { lang, translateMaterial, translateProduct, translateStatus, translateUnit } = useI18n();
  const isTr = lang === 'tr';

  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeQuery, setActiveQuery] = useState<QueryKey>('q1');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest<AnalyticsPayload>('/api/analytics');
    if (res.ok && res.data?.queries) {
      setData(res.data);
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
    { key: 'kvkk', label: isTr ? 'KVKK Maskeleme View' : 'KVKK / GDPR Masking' },
  ];

  const queries = data?.queries;
  const summary = data?.summary;
  const maxProductRev = Math.max(
    1,
    ...(queries?.q2.map((r) => Number(r.non_cancelled_order_value) || 0) ?? [1])
  );
  const maxMonthRev = Math.max(
    1,
    ...(queries?.q3.map((r) => Number(r.quotation_value) || 0) ?? [1])
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-olive flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            {isTr
              ? 'Canlı MySQL 8.0 View & Analitik Dashboard (03_business_queries.sql)'
              : 'Live MySQL 8.0 Views & Analytics Dashboard'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
            {isTr ? 'Atölye İş Zekası ve Canlı View Raporları' : 'Workshop Business Intelligence'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void fetchAnalytics()}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white text-xs font-semibold px-4 py-2.5 rounded-full transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          {isTr ? 'MySQL’den Yenile' : 'Refresh from MySQL'}
        </button>
      </div>

      {/* Live Steve Conger View KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
            <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
              <span>{isTr ? 'Toplam Sipariş Hacmi' : 'Total Order Value'}</span>
              <DollarSign className="w-4 h-4 text-olive" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-ink mt-2">
              {formatCurrency(summary.totalQuotedValue, lang)}
            </p>
            <p className="text-[11px] text-ink-muted mt-1">
              v_order_balance • {summary.orderCount} {isTr ? 'sipariş' : 'orders'}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
            <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
              <span>{isTr ? 'Tahsil Edilen / Alacak' : 'Collected / Due'}</span>
              <TrendingUp className="w-4 h-4 text-olive" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-olive mt-2">
              {formatCurrency(summary.totalPaidAmount, lang)}
            </p>
            <p className="text-[11px] text-amber-800 font-semibold mt-1">
              {isTr ? 'Kalan Bakiye:' : 'Outstanding:'}{' '}
              {formatCurrency(summary.totalOutstandingBalance, lang)}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-cream-dark shadow-card">
            <div className="flex items-center justify-between text-ink-muted text-xs font-bold uppercase tracking-wider">
              <span>{isTr ? 'Geciken Kaporalar (BR-04)' : 'Overdue Deposits'}</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-rose-700 mt-2">
              {summary.overdueCount} {isTr ? 'Sipariş' : 'Orders'}
            </p>
            <p className="text-[11px] text-ink-muted mt-1">
              v_overdue_deposits •{' '}
              {formatCurrency(summary.overdueShortfall, lang)} {isTr ? 'açık' : 'shortfall'}
            </p>
          </div>

          <div className="bg-olive text-white rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between text-white/80 text-xs font-bold uppercase tracking-wider">
              <span>{isTr ? 'Hammadde Stok Sağlığı' : 'Material Stock Health'}</span>
              <Boxes className="w-4 h-4 text-wood-oak" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold mt-2">
              {summary.materialCount} {isTr ? 'Malzeme' : 'Materials'}
            </p>
            <p className="text-[11px] text-white/85 mt-1">
              v_material_stock • {summary.totalStockUnits} {isTr ? 'birim toplam' : 'total units'}
            </p>
          </div>
        </div>
      )}

      {/* Real-Time Visual Charts from MySQL Views */}
      {queries && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">
                {isTr ? 'Ürün Bazlı Ciro Dağılımı (Q2)' : 'Revenue by Product (Q2)'}
              </h3>
              <span className="text-[11px] font-mono text-olive bg-olive-light px-2.5 py-0.5 rounded-full">
                v_quotation_totals
              </span>
            </div>
            <div className="space-y-3">
              {queries.q2.map((item) => {
                const val = Number(item.non_cancelled_order_value) || 0;
                const pct = Math.max(4, Math.round((val / maxProductRev) * 100));
                const dispName = translateProduct({
                  product_id: item.product_id,
                  name: item.product_name,
                  base_price: 0,
                  category: 'Living Room',
                  description: '',
                  svgType: 'bespoke-console',
                  default_delivery_fee: 0,
                  badge: '',
                }).name;
                return (
                  <div key={item.product_id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-ink">
                        {dispName} ({item.order_count})
                      </span>
                      <span className="font-bold text-olive">{formatCurrency(val, lang)}</span>
                    </div>
                    <div className="h-2.5 bg-cream rounded-full overflow-hidden">
                      <div
                        className="h-full bg-olive rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">
                {isTr ? 'Aylık Teklif & Sipariş Trendi (Q3 CTE + LAG)' : 'Monthly Sales Trend (Q3)'}
              </h3>
              <span className="text-[11px] font-mono text-olive bg-olive-light px-2.5 py-0.5 rounded-full">
                Window LAG()
              </span>
            </div>
            <div className="space-y-3">
              {queries.q3.map((m) => {
                const val = Number(m.quotation_value) || 0;
                const pct = Math.max(4, Math.round((val / maxMonthRev) * 100));
                return (
                  <div key={m.sales_month} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono font-bold text-ink">
                        {m.sales_month}{' '}
                        <span className="font-sans font-normal text-ink-muted">
                          ({m.orders_created} {isTr ? 'sipariş' : 'orders'})
                        </span>
                      </span>
                      <span className="font-bold text-ink">
                        {formatCurrency(val, lang)}{' '}
                        {m.month_over_month_pct !== null && (
                          <span
                            className={`ml-1 text-[11px] ${
                              m.month_over_month_pct >= 0 ? 'text-olive' : 'text-rose-700'
                            }`}
                          >
                            ({m.month_over_month_pct >= 0 ? '+' : ''}
                            {m.month_over_month_pct}%)
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 bg-cream rounded-full overflow-hidden">
                      <div
                        className="h-full bg-wood-warm rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Query Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {queryTabs.map((qt) => (
          <button
            key={qt.key}
            type="button"
            onClick={() => setActiveQuery(qt.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
              activeQuery === qt.key
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            {qt.key === 'kvkk' && <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            {qt.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-sm font-medium">
          {error}
        </div>
      )}

      {queries && (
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
                {queries.q1.map((r) => (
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
                {queries.q2.map((r) => (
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
                {queries.q3.map((r) => (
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
                {queries.q4.map((r) => (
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
                {queries.q5.map((r) => (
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
                {queries.q6.map((r) => (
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
                {queries.q7.map((r, idx) => (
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
                {queries.q8.map((r) => (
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
                {queries.q9.map((r, idx) => (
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

          {activeQuery === 'kvkk' && data?.kvkk && (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-olive bg-olive-light px-4 py-2.5 rounded-2xl">
                <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isTr
                  ? 'KVKK / GDPR Uyumluluğu: Doğrudan MySQL v_customers_masked ve v_orders_masked view’larından çekilen maskelenmiş PII verileri.'
                  : 'KVKK / GDPR Compliance: Live masked PII queried directly from MySQL views v_customers_masked & v_orders_masked.'}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                    v_customers_masked ({data.kvkk.customersMasked.length})
                  </h4>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-cream-dark text-ink-muted">
                        <th className="py-2 pr-3">ID</th>
                        <th className="py-2 pr-3">{isTr ? 'Maskelenmiş Ad' : 'Masked Name'}</th>
                        <th className="py-2">{isTr ? 'Maskelenmiş E-posta' : 'Masked Email'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-dark/50">
                      {data.kvkk.customersMasked.map((c) => (
                        <tr key={c.customer_id}>
                          <td className="py-2 pr-3 font-mono">#{c.customer_id}</td>
                          <td className="py-2 pr-3 font-mono font-semibold">{c.full_name_masked}</td>
                          <td className="py-2 font-mono text-ink-muted">{c.email_masked}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                    v_orders_masked ({data.kvkk.ordersMasked.length})
                  </h4>
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-cream-dark text-ink-muted">
                        <th className="py-2 pr-3">{isTr ? 'Sipariş' : 'Order'}</th>
                        <th className="py-2 pr-3">{isTr ? 'Durum' : 'Status'}</th>
                        <th className="py-2">{isTr ? 'Maskelenmiş Adres' : 'Masked Address'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-dark/50">
                      {data.kvkk.ordersMasked.map((o) => (
                        <tr key={o.order_id}>
                          <td className="py-2 pr-3 font-mono">#{o.order_id}</td>
                          <td className="py-2 pr-3 font-semibold">{translateStatus(o.status as never)}</td>
                          <td className="py-2 font-mono text-ink-muted">{o.delivery_address_masked}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
