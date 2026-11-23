import { describe, expect, it } from 'vitest';
import { createSeedDatabase } from '../data/seedData';
import {
  calculateOrderFinancials,
  calculateQuotationPricing,
  canAcceptQuotation,
  canCancelOrder,
  canDeleteCustomer,
  canDispatchOrder,
  canMoveToReadyForDelivery,
  evaluateProductionReadiness,
  getCustomerOrders,
  getQuotationOptionIds,
  validateBomInput,
  validateCustomizationOptionInput,
  validateMaterialStockInput,
  validateProductInput,
  validateRefundAmount,
  validateRestockInput,
} from '../utils/businessRules';

describe('Geppetto Business Rules & PostgreSQL Constraints', () => {
  it('computes dynamic quotation totals and exact 30% required deposit', () => {
    const db = createSeedDatabase();
    const product = db.products.find((p) => p.product_id === 1)!; // $1,250.00
    const selected = db.customizationOptions.filter((o) =>
      [102, 106, 107].includes(o.option_id)
    ); // +280 + 110 + 320 = 710
    const pricing = calculateQuotationPricing(product.base_price, selected, 100);

    expect(pricing.basePrice).toBe(1250);
    expect(pricing.optionsTotal).toBe(710);
    expect(pricing.deliveryFee).toBe(100);
    expect(pricing.totalAmount).toBe(2060);
    expect(pricing.requiredDeposit).toBe(618); // 30% of 2060
  });

  it('enforces ON DELETE RESTRICT for customers with linked quotations/orders', () => {
    const db = createSeedDatabase();
    const elenaCheck = canDeleteCustomer(1, db.quotations, db.orders);
    expect(elenaCheck.allowed).toBe(false);
    expect(elenaCheck.linkedQuotationsCount).toBeGreaterThan(0);
    expect(elenaCheck.linkedOrdersCount).toBeGreaterThan(0);

    const claraCheck = canDeleteCustomer(3, db.quotations, db.orders);
    expect(claraCheck.allowed).toBe(true);
    expect(claraCheck.linkedQuotationsCount).toBe(0);
    expect(claraCheck.linkedOrdersCount).toBe(0);
  });

  it('enforces 1:1 quotation-to-order acceptance, status, and validity window', () => {
    const db = createSeedDatabase();
    // Q-102 is ISSUED and valid
    const q102 = db.quotations.find((q) => q.quotation_id === 102)!;
    expect(canAcceptQuotation(q102, db.orders).allowed).toBe(true);

    // Q-101 is SUPERSEDED
    const q101 = db.quotations.find((q) => q.quotation_id === 101)!;
    expect(canAcceptQuotation(q101, db.orders).allowed).toBe(false);

    // Q-103 is expired
    const q103 = db.quotations.find((q) => q.quotation_id === 103)!;
    expect(canAcceptQuotation(q103, db.orders).allowed).toBe(false);

    // Q-104 already created Order #201 (1:1 rule)
    const q104 = db.quotations.find((q) => q.quotation_id === 104)!;
    expect(canAcceptQuotation(q104, db.orders).allowed).toBe(false);
  });

  it('enforces BR-07 strict customer isolation on orders', () => {
    const db = createSeedDatabase();
    const elenaOrders = getCustomerOrders(db.orders, 1);
    const marcusOrders = getCustomerOrders(db.orders, 2);

    expect(elenaOrders.every((o) => o.customer_id === 1)).toBe(true);
    expect(elenaOrders.some((o) => o.order_id === 208)).toBe(false);
    expect(marcusOrders.map((o) => o.order_id)).toEqual([208]);
  });

  it('enforces BR-04 (30% deposit required) and BR-05 (BOM stock or confirmed restock)', () => {
    const db = createSeedDatabase();

    // Order #201: CONFIRMED, deposit UNPAID -> blocked by BR-04
    const order201 = db.orders.find((o) => o.order_id === 201)!;
    const q104 = db.quotations.find((q) => q.quotation_id === 104)!;
    const p5 = db.products.find((p) => p.product_id === q104.product_id)!;
    const opts104 = getQuotationOptionIds(104, db.quotationOptions).map(
      (id) => db.customizationOptions.find((o) => o.option_id === id)!
    );
    const fin201 = calculateOrderFinancials(
      order201,
      calculateQuotationPricing(p5.base_price, opts104, q104.delivery_fee),
      db.payments
    );
    const bom5 = db.productMaterials.filter((pm) => pm.product_id === 5);
    const read201 = evaluateProductionReadiness(order201, fin201, bom5, db.materials);
    expect(read201.depositOk).toBe(false);
    expect(read201.bomOk).toBe(true);
    expect(read201.canStart).toBe(false);

    // Order #202: CONFIRMED, deposit PAID, Walnut shortage (4 < 18) with no restock -> blocked by BR-05
    const order202 = db.orders.find((o) => o.order_id === 202)!;
    const q105 = db.quotations.find((q) => q.quotation_id === 105)!;
    const p3 = db.products.find((p) => p.product_id === q105.product_id)!;
    const opts105 = getQuotationOptionIds(105, db.quotationOptions).map(
      (id) => db.customizationOptions.find((o) => o.option_id === id)!
    );
    const fin202 = calculateOrderFinancials(
      order202,
      calculateQuotationPricing(p3.base_price, opts105, q105.delivery_fee),
      db.payments
    );
    const bom3 = db.productMaterials.filter((pm) => pm.product_id === 3);
    const read202Blocked = evaluateProductionReadiness(order202, fin202, bom3, db.materials);
    expect(read202Blocked.depositOk).toBe(true);
    expect(read202Blocked.bomOk).toBe(false);
    expect(read202Blocked.canStart).toBe(false);

    // Confirming restock for Walnut Timber (material_id: 2) unblocks BR-05
    const materialsWithRestock = db.materials.map((m) =>
      m.material_id === 2 ? { ...m, restock_qty: 25, restock_date: '2026-11-28' } : m
    );
    const read202Allowed = evaluateProductionReadiness(order202, fin202, bom3, materialsWithRestock);
    expect(read202Allowed.bomOk).toBe(true);
    expect(read202Allowed.canStart).toBe(true);
  });

  it('enforces BR-08 and BR-09 cancellation rules', () => {
    const db = createSeedDatabase();
    // Order #201 is CONFIRMED -> allowed
    const o201 = db.orders.find((o) => o.order_id === 201)!;
    expect(canCancelOrder(o201, 5).allowed).toBe(true);

    // Order #203 is IN_PRODUCTION with 2 options -> allowed
    const o203 = db.orders.find((o) => o.order_id === 203)!;
    expect(getQuotationOptionIds(o203.quotation_id, db.quotationOptions).length).toBe(2);
    expect(canCancelOrder(o203, 2).allowed).toBe(true);

    // Order #204 is IN_PRODUCTION with 4 options -> blocked (BR-09)
    const o204 = db.orders.find((o) => o.order_id === 204)!;
    const count204 = getQuotationOptionIds(o204.quotation_id, db.quotationOptions).length;
    expect(count204).toBe(4);
    expect(canCancelOrder(o204, count204).allowed).toBe(false);

    // Order #205 is QUALITY_CHECK -> blocked
    const o205 = db.orders.find((o) => o.order_id === 205)!;
    expect(canCancelOrder(o205, 1).allowed).toBe(false);
  });

  it('enforces BR-10 quality inspection PASS gate and post-rework re-inspection', () => {
    const db = createSeedDatabase();
    // Order #205 is in QUALITY_CHECK with no inspection -> blocked
    const o205 = db.orders.find((o) => o.order_id === 205)!;
    expect(canMoveToReadyForDelivery(o205, db.qualityInspections, db.orderStatusHistory).allowed).toBe(false);

    // Adding a FAIL inspection does not unlock READY_FOR_DELIVERY
    const withFail = [
      ...db.qualityInspections,
      {
        inspection_id: 999,
        order_id: 205,
        inspected_at: new Date(Date.now() + 1000).toISOString(),
        result: 'FAIL' as const,
        notes: 'Finish blemish',
      },
    ];
    expect(canMoveToReadyForDelivery(o205, withFail, db.orderStatusHistory).allowed).toBe(false);

    // Adding a PASS inspection after latest QUALITY_CHECK unlocks READY_FOR_DELIVERY
    const withPass = [
      ...db.qualityInspections,
      {
        inspection_id: 1000,
        order_id: 205,
        inspected_at: new Date(Date.now() + 2000).toISOString(),
        result: 'PASS' as const,
        notes: 'Verified clean',
      },
    ];
    expect(canMoveToReadyForDelivery(o205, withPass, db.orderStatusHistory).allowed).toBe(true);
  });

  it('enforces BR-11 full payment settlement before dispatch', () => {
    const db = createSeedDatabase();
    // Order #206 is READY_FOR_DELIVERY with only 30% deposit paid -> blocked
    const o206 = db.orders.find((o) => o.order_id === 206)!;
    const q109 = db.quotations.find((q) => q.quotation_id === 109)!;
    const p2 = db.products.find((p) => p.product_id === q109.product_id)!;
    const opts109 = getQuotationOptionIds(109, db.quotationOptions).map(
      (id) => db.customizationOptions.find((o) => o.option_id === id)!
    );
    const pricing109 = calculateQuotationPricing(p2.base_price, opts109, q109.delivery_fee);
    const fin206Unpaid = calculateOrderFinancials(o206, pricing109, db.payments);

    expect(fin206Unpaid.remainingBalance).toBeGreaterThan(0);
    expect(canDispatchOrder(o206, fin206Unpaid).allowed).toBe(false);

    const paymentsWithBalance = [
      ...db.payments,
      {
        payment_id: 999,
        order_id: 206,
        payment_type: 'BALANCE' as const,
        amount: fin206Unpaid.remainingBalance,
        paid_at: new Date().toISOString(),
      },
    ];
    const fin206Paid = calculateOrderFinancials(o206, pricing109, paymentsWithBalance);
    expect(fin206Paid.remainingBalance).toBe(0);
    expect(canDispatchOrder(o206, fin206Paid).allowed).toBe(true);
  });

  it('validates PostgreSQL CHECK constraints and enum guards', () => {
    expect(validateProductInput({ name: 'Table', base_price: 0, default_delivery_fee: 50 })).not.toBeNull();
    expect(validateProductInput({ name: 'Table', base_price: 500, default_delivery_fee: -1 })).not.toBeNull();
    expect(validateProductInput({ name: 'Table', base_price: 500, default_delivery_fee: 50 })).toBeNull();

    expect(
      validateCustomizationOptionInput({
        option_group: 'INVALID_ENUM',
        option_value: 'Oak',
        extra_cost: 0,
      })
    ).not.toBeNull();
    expect(
      validateCustomizationOptionInput({
        option_group: 'FINISH',
        option_value: 'Matte Oil',
        extra_cost: -10,
      })
    ).not.toBeNull();
    expect(
      validateCustomizationOptionInput({
        option_group: 'FINISH',
        option_value: 'Matte Oil',
        extra_cost: 0,
      })
    ).toBeNull();

    expect(validateMaterialStockInput(-1)).not.toBeNull();
    expect(validateMaterialStockInput(0)).toBeNull();
    expect(validateRestockInput(0, '2026-12-01')).not.toBeNull();
    expect(validateRestockInput(10, '')).not.toBeNull();
    expect(validateRestockInput(10, '2026-12-01')).toBeNull();
    expect(validateBomInput(0)).not.toBeNull();
    expect(validateBomInput(5)).toBeNull();
    expect(validateRefundAmount(500, 300)).not.toBeNull();
    expect(validateRefundAmount(300, 300)).toBeNull();
  });
});
