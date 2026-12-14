import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Layers,
  PackagePlus,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { ResponsiveTable } from '../components/ui/ResponsiveTable';
import { useI18n } from '../i18n/I18nContext';
import { useGeppetto } from '../store/GeppettoContext';
import {
  FurnitureSvgType,
  OPTION_GROUPS,
  OptionGroup,
  Product,
  ProductCategory,
} from '../types/schema';
import { formatCurrency, formatExtraCost } from '../utils/format';

type AdminTab = 'MATERIALS' | 'PRODUCTS' | 'OPTIONS' | 'BOM';

export const Screen7WarehouseCatalogAdmin: React.FC = () => {
  const {
    lang,
    t,
    translateProduct,
    translateOption,
    translateCategory,
    translateMaterial,
    translateUnit,
    translateOptionGroup,
  } = useI18n();

  const {
    db,
    activeStaff,
    updateMaterialStock,
    scheduleMaterialRestock,
    receiveMaterialRestock,
    createMaterial,
    deleteMaterial,
    logShipment,
    createProduct,
    updateProduct,
    deleteProduct,
    createCustomizationOption,
    updateCustomizationOption,
    deleteCustomizationOption,
    upsertProductMaterial,
    deleteProductMaterial,
  } = useGeppetto();

  const [tab, setTab] = useState<AdminTab>('MATERIALS');
  const [busy, setBusy] = useState(false);
  const canWarehouseAct = activeStaff?.role === 'ADMIN' || activeStaff?.role === 'WAREHOUSE_OFFICER';

  // Materials inline inputs
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [restockQtyDrafts, setRestockQtyDrafts] = useState<Record<number, string>>({});
  const [restockDateDrafts, setRestockDateDrafts] = useState<Record<number, string>>({});

  // New material form
  const [newMatName, setNewMatName] = useState('');
  const [newMatUnit, setNewMatUnit] = useState('M3');
  const [newMatQty, setNewMatQty] = useState('25');
  const [newMatThreshold, setNewMatThreshold] = useState('10');

  // Product create / edit form
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodBasePrice, setProdBasePrice] = useState('950');
  const [prodCategory, setProdCategory] = useState<ProductCategory>('Living Room');
  const [prodSvgType, setProdSvgType] = useState<FurnitureSvgType>('bespoke-console');
  const [prodDeliveryFee, setProdDeliveryFee] = useState('100');
  const [prodDescription, setProdDescription] = useState('');

  // Customization options manager
  const [selectedOptProductId, setSelectedOptProductId] = useState<number>(
    db.products[0]?.product_id ?? 1
  );
  const [editingOptionId, setEditingOptionId] = useState<number | null>(null);
  const [optGroup, setOptGroup] = useState<OptionGroup>('MATERIAL');
  const [optValue, setOptValue] = useState('');
  const [optExtraCost, setOptExtraCost] = useState('0');

  // BOM manager
  const [selectedBomProductId, setSelectedBomProductId] = useState<number>(
    db.products[0]?.product_id ?? 1
  );
  const [bomMaterialId, setBomMaterialId] = useState<number>(db.materials[0]?.material_id ?? 1);
  const [bomQtyRequired, setBomQtyRequired] = useState('10');

  useEffect(() => {
    if (db.products.length > 0) {
      if (!db.products.some((p) => p.product_id === selectedOptProductId)) {
        setSelectedOptProductId(db.products[0].product_id);
      }
      if (!db.products.some((p) => p.product_id === selectedBomProductId)) {
        setSelectedBomProductId(db.products[0].product_id);
      }
    }
    if (db.materials.length > 0 && !db.materials.some((m) => m.material_id === bomMaterialId)) {
      setBomMaterialId(db.materials[0].material_id);
    }
  }, [db.products, db.materials, selectedOptProductId, selectedBomProductId, bomMaterialId]);

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await createMaterial({
      name: newMatName,
      unit: newMatUnit,
      qtyOnHand: Number(newMatQty),
      lowStockThreshold: Number(newMatThreshold),
    });
    setBusy(false);
    if (res.ok) {
      setNewMatName('');
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdBasePrice('950');
    setProdCategory('Living Room');
    setProdSvgType('bespoke-console');
    setProdDeliveryFee('100');
    setProdDescription('');
  };

  const startEditingProduct = (product: Product) => {
    setEditingProductId(product.product_id);
    setProdName(product.name);
    setProdBasePrice(String(product.base_price));
    setProdCategory(product.category);
    setProdSvgType(product.svgType);
    setProdDeliveryFee(String(product.default_delivery_fee));
    setProdDescription(product.description);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (editingProductId !== null) {
      const res = await updateProduct(editingProductId, {
        name: prodName,
        basePrice: Number(prodBasePrice),
        category: prodCategory,
        description: prodDescription,
        defaultDeliveryFee: Number(prodDeliveryFee),
      });
      setBusy(false);
      if (res.ok) {
        resetProductForm();
      }
      return;
    }

    const res = await createProduct({
      name: prodName,
      basePrice: Number(prodBasePrice),
      category: prodCategory,
      description: prodDescription,
      svgType: prodSvgType,
      defaultDeliveryFee: Number(prodDeliveryFee),
      badge: 'Bespoke Edition',
    });
    setBusy(false);
    if (res.ok) {
      resetProductForm();
      if (res.id) {
        setSelectedOptProductId(res.id);
        setSelectedBomProductId(res.id);
      }
    }
  };

  const resetOptionForm = () => {
    setEditingOptionId(null);
    setOptValue('');
    setOptExtraCost('0');
  };

  const handleCreateOption = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (editingOptionId !== null) {
      const res = await updateCustomizationOption(editingOptionId, {
        optionValue: optValue,
        extraCost: Number(optExtraCost),
      });
      setBusy(false);
      if (res.ok) {
        resetOptionForm();
      }
      return;
    }
    const res = await createCustomizationOption({
      productId: selectedOptProductId,
      optionGroup: optGroup,
      optionValue: optValue,
      extraCost: Number(optExtraCost),
    });
    setBusy(false);
    if (res.ok) {
      resetOptionForm();
    }
  };

  const handleUpsertBom = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await upsertProductMaterial(selectedBomProductId, bomMaterialId, Number(bomQtyRequired));
    setBusy(false);
  };

  const defaultRestockDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-olive">
          {t.warehouse.eyebrow}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-1">
          {t.warehouse.title}
        </h1>
        <p className="text-sm text-ink-muted mt-1">{t.warehouse.subtitle}</p>
        {!canWarehouseAct && (
          <p className="mt-2 inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold px-3 py-1.5 rounded-full">
            {lang === 'tr'
              ? 'Salt okunur görünüm — Değişiklikler için Depo Sorumlusu yetkisi gerekir'
              : 'Read-only view — Warehouse Officer role required to edit'}
          </p>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            {
              key: 'MATERIALS',
              label: `${t.warehouse.tabMaterials} (${db.materials.length})`,
              icon: Boxes,
            },
            {
              key: 'PRODUCTS',
              label: `${t.warehouse.tabProducts} (${db.products.length})`,
              icon: PackagePlus,
            },
            {
              key: 'OPTIONS',
              label: `${t.warehouse.tabOptions} (${db.customizationOptions.length})`,
              icon: Layers,
            },
            {
              key: 'BOM',
              label: `${t.warehouse.tabBom} (${db.productMaterials.length})`,
              icon: Truck,
            },
          ] as {
            key: AdminTab;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }[]
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all ${
              tab === key
                ? 'bg-olive text-white shadow-xs'
                : 'bg-cream text-ink-muted hover:bg-cream-dark/70 hover:text-ink'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: MATERIALS & REPLENISHMENT */}
      {tab === 'MATERIALS' && (
        <div className="space-y-6">
          <ResponsiveTable
            caption={t.warehouse.tabMaterials}
            captionId="warehouse-materials-caption"
            headers={[
              t.warehouse.colMaterial,
              t.warehouse.colUnit,
              t.warehouse.colOnHand,
              t.warehouse.colStatus,
              t.warehouse.colScheduledRestock,
              t.warehouse.colUpdateStock,
              t.warehouse.colScheduleRestock,
            ]}
            isEmpty={db.materials.length === 0}
          >
            {db.materials.map((mat) => {
              const isLow = mat.qty_on_hand <= mat.low_stock_threshold;
              const stockVal = stockDrafts[mat.material_id] ?? String(mat.qty_on_hand);
              const rQtyVal = restockQtyDrafts[mat.material_id] ?? String(mat.restock_qty ?? 20);
              const rDateVal =
                restockDateDrafts[mat.material_id] ?? (mat.restock_date || defaultRestockDate);

              return (
                <tr key={mat.material_id} className="hover:bg-canvas/70">
                  <th scope="row" className="px-4 py-3.5 text-ink font-bold">
                    {translateMaterial(mat.name)}
                    <span className="block text-[11px] font-mono font-normal text-ink-muted">
                      #{mat.material_id} • {t.warehouse.thresholdLabel}: {mat.low_stock_threshold}
                    </span>
                  </th>
                  <td data-label={t.warehouse.colUnit} className="px-4 py-3.5 text-ink-muted">
                    {translateUnit(mat.unit)}
                  </td>
                  <td
                    data-label={t.warehouse.colOnHand}
                    className="px-4 py-3.5 font-extrabold text-ink whitespace-nowrap"
                  >
                    {mat.qty_on_hand} {translateUnit(mat.unit)}
                  </td>
                  <td data-label={t.warehouse.colStatus} className="px-4 py-3.5">
                    {isLow ? (
                      <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        {t.warehouse.lowStock}
                      </span>
                    ) : (
                      <span className="inline-flex items-center bg-olive-light text-olive border border-olive/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                        {t.warehouse.healthy}
                      </span>
                    )}
                  </td>
                  <td data-label={t.warehouse.colScheduledRestock} className="px-4 py-3.5 text-xs">
                    {mat.restock_date && mat.restock_qty ? (
                      <div className="space-y-1">
                        <span className="font-bold text-olive block">
                          +{mat.restock_qty} {translateUnit(mat.unit)} ({mat.restock_date})
                        </span>
                        <button
                          type="button"
                          onClick={() => void receiveMaterialRestock(mat.material_id)}
                          className="text-[11px] font-bold bg-olive-light text-olive hover:bg-olive hover:text-white px-2.5 py-1 rounded-lg transition-colors"
                        >
                          {t.warehouse.receiveDelivery}
                        </button>
                      </div>
                    ) : (
                      <span className="text-ink-muted italic">{t.warehouse.noRestock}</span>
                    )}
                  </td>
                  <td data-label={t.warehouse.colUpdateStock} className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 justify-end sm:justify-start">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`${t.warehouse.colUpdateStock}: ${translateMaterial(mat.name)}`}
                        value={stockVal}
                        onChange={(e) =>
                          setStockDrafts((p) => ({ ...p, [mat.material_id]: e.target.value }))
                        }
                        className="w-20 bg-canvas border border-cream-dark rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => void updateMaterialStock(mat.material_id, Number(stockVal))}
                        className="bg-cream hover:bg-cream-dark text-ink text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-cream-dark transition-colors"
                      >
                        {t.warehouse.saveBtn}
                      </button>
                    </div>
                  </td>
                  <td data-label={t.warehouse.colScheduleRestock} className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5 justify-end sm:justify-start">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        aria-label={`${t.warehouse.colScheduleRestock}: ${translateMaterial(mat.name)}`}
                        value={rQtyVal}
                        onChange={(e) =>
                          setRestockQtyDrafts((p) => ({ ...p, [mat.material_id]: e.target.value }))
                        }
                        className="w-16 bg-canvas border border-cream-dark rounded-lg px-2 py-1.5 text-xs font-semibold text-ink"
                      />
                      <input
                        type="date"
                        aria-label={t.warehouse.colScheduleRestock}
                        value={rDateVal}
                        onChange={(e) =>
                          setRestockDateDrafts((p) => ({ ...p, [mat.material_id]: e.target.value }))
                        }
                        className="bg-canvas border border-cream-dark rounded-lg px-2 py-1.5 text-xs text-ink"
                      />
                      <button
                        type="button"
                        disabled={!canWarehouseAct || busy}
                        onClick={() =>
                          void scheduleMaterialRestock(mat.material_id, Number(rQtyVal), rDateVal)
                        }
                        className="bg-olive hover:bg-olive-hover disabled:opacity-50 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors"
                      >
                        {t.warehouse.scheduleBtn}
                      </button>
                      <button
                        type="button"
                        disabled={!canWarehouseAct || busy}
                        onClick={() => void deleteMaterial(mat.material_id)}
                        title={lang === 'tr' ? 'Hammaddeyi sil (ON DELETE RESTRICT)' : 'Delete material (ON DELETE RESTRICT)'}
                        aria-label={`${lang === 'tr' ? 'Sil' : 'Delete'}: ${translateMaterial(mat.name)}`}
                        className="text-ink-muted hover:text-rose-600 disabled:opacity-40 p-1.5 rounded-lg border border-cream-dark bg-white transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </ResponsiveTable>

          {/* Add New Material Form */}
          <form
            onSubmit={(e) => void handleCreateMaterial(e)}
            className="bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4"
          >
            <h2 className="text-base font-bold text-ink">{t.warehouse.addMaterialTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
              <div className="geppetto-field lg:col-span-2">
                <label htmlFor="new-mat-name" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.matNameLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="new-mat-name"
                  type="text"
                  required
                  value={newMatName}
                  onChange={(e) => setNewMatName(e.target.value)}
                  placeholder={t.warehouse.matNamePlaceholder}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div className="geppetto-field">
                <label htmlFor="new-mat-unit" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.matUnitLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <select
                  id="new-mat-unit"
                  required
                  value={newMatUnit}
                  onChange={(e) => setNewMatUnit(e.target.value)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                >
                  {(['M3', 'M2', 'KG', 'METER', 'PIECE'] as const).map((u) => (
                    <option key={u} value={u}>
                      {u} ({translateUnit(u)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="geppetto-field">
                <label htmlFor="new-mat-qty" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.initialQtyLabel}
                </label>
                <input
                  id="new-mat-qty"
                  type="number"
                  min="0"
                  required
                  value={newMatQty}
                  onChange={(e) => setNewMatQty(e.target.value)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div className="geppetto-field flex gap-2">
                <div className="flex-1">
                  <label htmlFor="new-mat-thresh" className="block text-xs font-bold text-ink mb-1">
                    {t.warehouse.alertThreshLabel}
                  </label>
                  <input
                    id="new-mat-thresh"
                    type="number"
                    min="0"
                    required
                    value={newMatThreshold}
                    onChange={(e) => setNewMatThreshold(e.target.value)}
                    className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="self-end min-h-[44px] inline-flex items-center gap-1.5 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {t.warehouse.addBtn}
                </button>
              </div>
            </div>
          </form>

          {/* FIFO Shipments Batch Log & Form */}
          <div className="bg-white rounded-3xl border border-cream-dark p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                  <Truck className="w-4 h-4 text-olive" aria-hidden="true" />
                  {lang === 'tr' ? 'Hammadde Sevkiyat Partileri (FIFO)' : 'Material Shipments (FIFO Batches)'}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  {lang === 'tr'
                    ? 'Üretim başladığında stok en eski sevkiyat partisinden (FIFO) düşülür.'
                    : 'When production starts, stock is deducted from the oldest shipment batch first (FIFO).'}
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                const materialId = Number(fd.get('shipMaterialId'));
                const supplierName = String(fd.get('shipSupplier') || 'Anatolian Timber & Hardware');
                const qtyReceived = Number(fd.get('shipQty'));
                const unitCost = Number(fd.get('shipUnitCost'));
                if (!materialId || qtyReceived <= 0 || unitCost < 0) return;
                setBusy(true);
                await logShipment({ materialId, supplierName, qtyReceived, unitCost });
                setBusy(false);
                form.reset();
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-cream/50 p-4 rounded-2xl border border-cream-dark/70"
            >
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {lang === 'tr' ? 'Hammadde' : 'Material'}
                </label>
                <select
                  name="shipMaterialId"
                  required
                  defaultValue={db.materials[0]?.material_id ?? ''}
                  className="w-full min-h-[42px] bg-white border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                >
                  {db.materials.map((m) => (
                    <option key={m.material_id} value={m.material_id}>
                      {translateMaterial(m.name)} ({translateUnit(m.unit)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {lang === 'tr' ? 'Tedarikçi' : 'Supplier'}
                </label>
                <input
                  name="shipSupplier"
                  type="text"
                  required
                  defaultValue="Anatolian Timber & Hardware"
                  className="w-full min-h-[42px] bg-white border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {lang === 'tr' ? 'Gelen Miktar' : 'Qty Received'}
                </label>
                <input
                  name="shipQty"
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  placeholder="25"
                  className="w-full min-h-[42px] bg-white border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">
                  {lang === 'tr' ? 'Birim Maliyet (₺)' : 'Unit Cost (₺)'}
                </label>
                <input
                  name="shipUnitCost"
                  type="number"
                  min="0.01"
                  step="0.50"
                  required
                  placeholder="45.00"
                  className="w-full min-h-[42px] bg-white border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {lang === 'tr' ? 'Sevkiyat Ekle' : 'Log Shipment'}
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-cream-dark text-ink-muted">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">{lang === 'tr' ? 'Hammadde' : 'Material'}</th>
                    <th className="py-2 pr-3 font-semibold">{lang === 'tr' ? 'Tedarikçi' : 'Supplier'}</th>
                    <th className="py-2 pr-3 font-semibold">{lang === 'tr' ? 'Birim Maliyet' : 'Unit Cost'}</th>
                    <th className="py-2 pr-3 font-semibold">{lang === 'tr' ? 'Kalan / Gelen' : 'Remaining / Recv'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-dark/50">
                  {(db.shipments ?? []).map((sh) => {
                    const mat = db.materials.find((m) => m.material_id === sh.material_id);
                    return (
                      <tr key={sh.shipment_id} className="hover:bg-cream/30">
                        <td className="py-2.5 pr-3 font-mono text-xs text-ink-muted">#{sh.shipment_id}</td>
                        <td className="py-2.5 pr-3 font-semibold text-ink">
                          {mat ? translateMaterial(mat.name) : `#${sh.material_id}`}
                        </td>
                        <td className="py-2.5 pr-3 text-ink-muted">{sh.supplier_name}</td>
                        <td className="py-2.5 pr-3 font-semibold text-olive">
                          {formatCurrency(sh.unit_cost, lang)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs">
                          <span className={sh.qty_remaining === 0 ? 'text-rose-600 font-bold' : 'text-ink font-bold'}>
                            {sh.qty_remaining}
                          </span>
                          {' / '}
                          {sh.qty_received} {mat ? translateUnit(mat.unit) : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS CATALOG ADMIN */}
      {tab === 'PRODUCTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <ResponsiveTable
              caption={t.warehouse.tabProducts}
              captionId="admin-products-caption"
              headers={[
                t.warehouse.colId,
                t.warehouse.colProductName,
                t.warehouse.colCategory,
                t.warehouse.colBasePrice,
                t.warehouse.colDeliveryFee,
                t.warehouse.colAction,
              ]}
              isEmpty={db.products.length === 0}
            >
              {db.products.map((p) => {
                const display = translateProduct(p);
                return (
                  <tr key={p.product_id} className="hover:bg-canvas/70">
                    <th scope="row" className="px-4 py-3 font-mono font-bold text-ink">
                      #{p.product_id}
                    </th>
                    <td data-label={t.warehouse.colProductName} className="px-4 py-3 font-bold text-ink">
                      {display.name}
                    </td>
                    <td data-label={t.warehouse.colCategory} className="px-4 py-3 text-xs text-ink-muted">
                      {translateCategory(p.category)}
                    </td>
                    <td data-label={t.warehouse.colBasePrice} className="px-4 py-3 font-bold text-olive">
                      {formatCurrency(p.base_price, lang)}
                    </td>
                    <td data-label={t.warehouse.colDeliveryFee} className="px-4 py-3 text-ink">
                      {formatCurrency(p.default_delivery_fee, lang)}
                    </td>
                    <td data-label={t.warehouse.colAction} className="px-4 py-3">
                      <div className="flex items-center gap-1.5 justify-end sm:justify-start">
                        <button
                          type="button"
                          onClick={() => startEditingProduct(p)}
                          className="inline-flex items-center gap-1 bg-cream hover:bg-cream-dark text-ink text-xs font-semibold px-3 py-1.5 rounded-xl border border-cream-dark transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.warehouse.editBtn}
                        </button>
                        <button
                          type="button"
                          disabled={!canWarehouseAct || busy}
                          onClick={() => void deleteProduct(p.product_id)}
                          title={lang === 'tr' ? 'Ürünü sil (ON DELETE RESTRICT)' : 'Delete product (ON DELETE RESTRICT)'}
                          aria-label={`${lang === 'tr' ? 'Sil' : 'Delete'}: ${display.name}`}
                          className="text-ink-muted hover:text-rose-600 disabled:opacity-40 p-1.5 rounded-xl border border-cream-dark bg-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </ResponsiveTable>
          </div>

          <form
            onSubmit={(e) => void handleSaveProduct(e)}
            className="lg:col-span-5 bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">
                {editingProductId !== null
                  ? `${t.warehouse.editProductTitle} #${editingProductId}`
                  : t.warehouse.addProductTitle}
              </h2>
              {editingProductId !== null && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-semibold text-ink-muted hover:text-ink underline"
                >
                  {t.warehouse.cancelEdit}
                </button>
              )}
            </div>
            <div className="geppetto-field">
              <label htmlFor="prod-name" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.prodNameLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder={t.warehouse.prodNamePlaceholder}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="geppetto-field">
                <label htmlFor="prod-price" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.basePriceLabel}{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={prodBasePrice}
                  onChange={(e) => setProdBasePrice(e.target.value)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
              <div className="geppetto-field">
                <label htmlFor="prod-delivery" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.deliveryFeeLabel}
                </label>
                <input
                  id="prod-delivery"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={prodDeliveryFee}
                  onChange={(e) => setProdDeliveryFee(e.target.value)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="geppetto-field">
                <label htmlFor="prod-cat" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.categoryLabel}
                </label>
                <select
                  id="prod-cat"
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
                >
                  <option value="Living Room">{translateCategory('Living Room')}</option>
                  <option value="Study Room">{translateCategory('Study Room')}</option>
                  <option value="Bedroom">{translateCategory('Bedroom')}</option>
                  <option value="Dining Room">{translateCategory('Dining Room')}</option>
                </select>
              </div>
              <div className="geppetto-field">
                <label htmlFor="prod-svg" className="block text-xs font-bold text-ink mb-1">
                  {t.warehouse.silhouetteLabel}
                </label>
                <select
                  id="prod-svg"
                  disabled={editingProductId !== null}
                  value={prodSvgType}
                  onChange={(e) => setProdSvgType(e.target.value as FurnitureSvgType)}
                  className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive disabled:opacity-60"
                >
                  {(
                    [
                      'bespoke-console',
                      'dining-table',
                      'coffee-table',
                      'bookshelf',
                      'wardrobe',
                      'bed-frame',
                      'tv-unit',
                      'study-desk',
                      'modular-sofa',
                    ] as const
                  ).map((svg) => (
                    <option key={svg} value={svg}>
                      {t.silhouettes[svg]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="geppetto-field">
              <label htmlFor="prod-desc" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.descLabel}
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                value={prodDescription}
                onChange={(e) => setProdDescription(e.target.value)}
                placeholder={t.warehouse.descPlaceholder}
                className="w-full bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
            >
              {editingProductId !== null ? t.warehouse.saveProdBtn : t.warehouse.addProdBtn}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: CUSTOMIZATION OPTIONS */}
      {tab === 'OPTIONS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-cream-dark flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="opt-prod-filter" className="text-xs font-bold text-ink">
                {t.warehouse.filterByProd}
              </label>
              <select
                id="opt-prod-filter"
                value={selectedOptProductId}
                onChange={(e) => setSelectedOptProductId(Number(e.target.value))}
                className="bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm font-semibold text-ink outline-none focus:border-olive"
              >
                {db.products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    #{p.product_id} — {translateProduct(p).name}
                  </option>
                ))}
              </select>
            </div>

            <ResponsiveTable
              caption={t.warehouse.tabOptions}
              captionId="admin-options-caption"
              headers={[
                t.warehouse.colId,
                t.warehouse.colOptGroup,
                t.warehouse.colOptValue,
                t.warehouse.colExtraCost,
                t.warehouse.colAction,
              ]}
              isEmpty={
                db.customizationOptions.filter((o) => o.product_id === selectedOptProductId)
                  .length === 0
              }
            >
              {db.customizationOptions
                .filter((o) => o.product_id === selectedOptProductId)
                .map((opt) => (
                  <tr key={opt.option_id} className="hover:bg-canvas/70">
                    <th scope="row" className="px-4 py-3 font-mono font-bold text-ink">
                      #{opt.option_id}
                    </th>
                    <td data-label={t.warehouse.colOptGroup} className="px-4 py-3">
                      <span className="bg-olive-light text-olive text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                        {translateOptionGroup(opt.option_group).title}
                      </span>
                    </td>
                    <td data-label={t.warehouse.colOptValue} className="px-4 py-3 font-semibold text-ink">
                      {translateOption(opt.option_value)}
                    </td>
                    <td data-label={t.warehouse.colExtraCost} className="px-4 py-3 font-bold text-olive">
                      {formatExtraCost(opt.extra_cost, lang)}
                    </td>
                    <td data-label={t.warehouse.colAction} className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!canWarehouseAct}
                          onClick={() => {
                            setEditingOptionId(opt.option_id);
                            setOptGroup(opt.option_group);
                            setOptValue(opt.option_value);
                            setOptExtraCost(String(opt.extra_cost));
                          }}
                          aria-label={`${t.warehouse.editBtn}: ${translateOption(opt.option_value)}`}
                          className="text-ink-muted hover:text-olive disabled:opacity-40 p-1 transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={!canWarehouseAct}
                          onClick={() => void deleteCustomizationOption(opt.option_id)}
                          aria-label={`${t.warehouse.deleteOptAria}: ${translateOption(opt.option_value)}`}
                          className="text-ink-muted hover:text-rose-600 disabled:opacity-40 p-1 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </ResponsiveTable>
          </div>

          <form
            onSubmit={(e) => void handleCreateOption(e)}
            className="lg:col-span-5 bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4 self-start"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">
                {editingOptionId !== null
                  ? lang === 'tr'
                    ? `Seçeneği Düzenle #${editingOptionId}`
                    : `Edit Option #${editingOptionId}`
                  : t.warehouse.addOptionTitle}
              </h2>
              {editingOptionId !== null && (
                <button
                  type="button"
                  onClick={resetOptionForm}
                  className="text-xs font-semibold text-ink-muted hover:text-ink underline"
                >
                  {t.warehouse.cancelEdit}
                </button>
              )}
            </div>
            <p className="text-xs text-ink-muted">{t.warehouse.addOptionDesc}</p>

            <div className="geppetto-field">
              <label htmlFor="opt-group" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.optGroupLabel}
              </label>
              <select
                id="opt-group"
                disabled={editingOptionId !== null}
                value={optGroup}
                onChange={(e) => setOptGroup(e.target.value as OptionGroup)}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive disabled:opacity-60"
              >
                {OPTION_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {translateOptionGroup(g).title}
                  </option>
                ))}
              </select>
            </div>

            <div className="geppetto-field">
              <label htmlFor="opt-value" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.optValueLabel}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="opt-value"
                type="text"
                required
                value={optValue}
                onChange={(e) => setOptValue(e.target.value)}
                placeholder={t.warehouse.optValuePlaceholder}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <div className="geppetto-field">
              <label htmlFor="opt-cost" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.extraCostLabel}
              </label>
              <input
                id="opt-cost"
                type="number"
                step="0.01"
                min="0"
                required
                value={optExtraCost}
                onChange={(e) => setOptExtraCost(e.target.value)}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !canWarehouseAct}
              className="w-full min-h-[46px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
            >
              {editingOptionId !== null
                ? lang === 'tr'
                  ? 'Seçeneği Güncelle'
                  : 'Save Option Changes'
                : `${t.warehouse.addOptBtn} (#${selectedOptProductId})`}
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: BILL OF MATERIALS */}
      {tab === 'BOM' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-cream-dark flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="bom-prod-filter" className="text-xs font-bold text-ink">
                {t.warehouse.selectBomProd}
              </label>
              <select
                id="bom-prod-filter"
                value={selectedBomProductId}
                onChange={(e) => setSelectedBomProductId(Number(e.target.value))}
                className="bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm font-semibold text-ink outline-none focus:border-olive"
              >
                {db.products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    #{p.product_id} — {translateProduct(p).name}
                  </option>
                ))}
              </select>
            </div>

            <ResponsiveTable
              caption={t.warehouse.tabBom}
              captionId="admin-bom-caption"
              headers={[
                t.warehouse.colMaterial,
                t.warehouse.colQtyRequired,
                t.warehouse.colOnHand,
                t.warehouse.colUnit,
                t.warehouse.colRemove,
              ]}
              isEmpty={
                db.productMaterials.filter((pm) => pm.product_id === selectedBomProductId)
                  .length === 0
              }
            >
              {db.productMaterials
                .filter((pm) => pm.product_id === selectedBomProductId)
                .map((pm) => {
                  const mat = db.materials.find((m) => m.material_id === pm.material_id);
                  return (
                    <tr key={`${pm.product_id}-${pm.material_id}`} className="hover:bg-canvas/70">
                      <th scope="row" className="px-4 py-3 font-bold text-ink">
                        {mat ? translateMaterial(mat.name) : `#${pm.material_id}`}
                      </th>
                      <td data-label={t.warehouse.colQtyRequired} className="px-4 py-3 font-bold text-olive">
                        {pm.qty_required}
                      </td>
                      <td data-label={t.warehouse.colOnHand} className="px-4 py-3 text-ink">
                        {mat?.qty_on_hand ?? 0}
                      </td>
                      <td data-label={t.warehouse.colUnit} className="px-4 py-3 text-ink-muted">
                        {mat ? translateUnit(mat.unit) : ''}
                      </td>
                      <td data-label={t.warehouse.colRemove} className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void deleteProductMaterial(pm.product_id, pm.material_id)}
                          aria-label={`${t.warehouse.colRemove}: ${mat ? translateMaterial(mat.name) : ''}`}
                          className="text-ink-muted hover:text-rose-600 p-1 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </ResponsiveTable>
          </div>

          <form
            onSubmit={(e) => void handleUpsertBom(e)}
            className="lg:col-span-5 bg-white rounded-3xl border border-cream-dark p-6 shadow-card space-y-4 self-start"
          >
            <h2 className="text-base font-bold text-ink">{t.warehouse.assignBomTitle}</h2>
            <p className="text-xs text-ink-muted">{t.warehouse.assignBomDesc}</p>

            <div className="geppetto-field">
              <label htmlFor="bom-mat-select" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.rawMatLabel}
              </label>
              <select
                id="bom-mat-select"
                value={bomMaterialId}
                onChange={(e) => setBomMaterialId(Number(e.target.value))}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3 py-2 text-sm text-ink outline-none focus:border-olive"
              >
                {db.materials.map((m) => (
                  <option key={m.material_id} value={m.material_id}>
                    {translateMaterial(m.name)} ({m.qty_on_hand} {translateUnit(m.unit)}{' '}
                    {t.warehouse.onHandSuffix})
                  </option>
                ))}
              </select>
            </div>

            <div className="geppetto-field">
              <label htmlFor="bom-qty-req" className="block text-xs font-bold text-ink mb-1">
                {t.warehouse.qtyReqLabel}
              </label>
              <input
                id="bom-qty-req"
                type="number"
                step="0.5"
                min="0.5"
                required
                value={bomQtyRequired}
                onChange={(e) => setBomQtyRequired(e.target.value)}
                className="w-full min-h-[44px] bg-canvas border border-cream-dark rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-olive"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] bg-olive hover:bg-olive-hover disabled:opacity-60 text-white font-semibold text-sm py-2.5 rounded-xl transition-colors"
            >
              {t.warehouse.saveBomBtn}
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
