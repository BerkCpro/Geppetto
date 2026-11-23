export const DEPOSIT_RATE = 0.3;
export const DEPOSIT_WINDOW_DAYS = 5;
export const QUOTATION_VALIDITY_DAYS = 14;
export const MAX_PRODUCTION_CANCEL_OPTIONS = 2;

export const OPTION_GROUPS = ['MATERIAL', 'COLOR', 'FINISH', 'OTHER'];
export const PRODUCT_CATEGORIES = ['Dining Room', 'Study Room', 'Bedroom', 'Living Room'];
export const STAFF_ROLES = [
  'ADMIN',
  'ACCOUNTANT',
  'PRODUCTION_MANAGER',
  'QUALITY_INSPECTOR',
  'WAREHOUSE_OFFICER',
];

export function roundCurrency(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

export function calculateQuotationPricing(basePrice, selectedOptions, deliveryFee) {
  const safeBase = Math.max(0, roundCurrency(basePrice));
  const optionsTotal = roundCurrency(
    selectedOptions.reduce((sum, opt) => sum + Math.max(0, Number(opt.extra_cost) || 0), 0)
  );
  const safeDelivery = Math.max(0, roundCurrency(deliveryFee));
  const totalAmount = roundCurrency(safeBase + optionsTotal + safeDelivery);
  const requiredDeposit = roundCurrency(totalAmount * DEPOSIT_RATE);

  return {
    basePrice: safeBase,
    optionsTotal,
    deliveryFee: safeDelivery,
    totalAmount,
    requiredDeposit,
  };
}

export function calculateOrderFinancials(order, pricing, allPayments) {
  const orderPayments = allPayments.filter((p) => p.order_id === order.order_id);

  const depositPaid = roundCurrency(
    orderPayments.filter((p) => p.payment_type === 'DEPOSIT').reduce((s, p) => s + p.amount, 0)
  );
  const balancePaid = roundCurrency(
    orderPayments.filter((p) => p.payment_type === 'BALANCE').reduce((s, p) => s + p.amount, 0)
  );
  const refundTotal = roundCurrency(
    orderPayments.filter((p) => p.payment_type === 'REFUND').reduce((s, p) => s + p.amount, 0)
  );

  const grossPaid = roundCurrency(depositPaid + balancePaid);
  const netPaid = roundCurrency(Math.max(0, grossPaid - refundTotal));
  const remainingBalance = roundCurrency(Math.max(0, pricing.totalAmount - grossPaid));
  const refundableAmount = roundCurrency(Math.max(0, grossPaid - refundTotal));

  const createdDate = new Date(order.created_at);
  const depositDueDate = new Date(
    createdDate.getTime() + DEPOSIT_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  return {
    totalPrice: pricing.totalAmount,
    requiredDeposit: pricing.requiredDeposit,
    depositPaid,
    balancePaid,
    refundTotal,
    grossPaid,
    netPaid,
    remainingBalance,
    refundableAmount,
    isDepositSatisfied: depositPaid >= roundCurrency(pricing.requiredDeposit - 0.01),
    isFullyPaid: remainingBalance <= 0.01,
    depositDueAt: depositDueDate.toISOString(),
  };
}

export function canAcceptQuotation(quotation, orders, now = new Date()) {
  const existingOrder = orders.find((o) => o.quotation_id === quotation.quotation_id);
  if (existingOrder) {
    return {
      allowed: false,
      code: 'QUOTATION_ALREADY_ORDERED',
      message: `Quotation #Q-${quotation.quotation_id} already created Order #${existingOrder.order_id}.`,
    };
  }
  if (quotation.status === 'SUPERSEDED') {
    return {
      allowed: false,
      code: 'QUOTATION_SUPERSEDED',
      message: `Quotation #Q-${quotation.quotation_id} has been superseded by a newer revision.`,
    };
  }
  if (quotation.status === 'ACCEPTED') {
    return {
      allowed: false,
      code: 'QUOTATION_ALREADY_ACCEPTED',
      message: `Quotation #Q-${quotation.quotation_id} has already been accepted.`,
    };
  }
  const validUntilMs = new Date(quotation.valid_until).getTime();
  if (Number.isNaN(validUntilMs) || now.getTime() > validUntilMs) {
    return {
      allowed: false,
      code: 'QUOTATION_EXPIRED',
      message: `Quotation #Q-${quotation.quotation_id} expired on ${String(quotation.valid_until).slice(0, 10)}.`,
    };
  }
  return { allowed: true, code: 'OK', message: 'Ready for acceptance.' };
}

export function canCancelOrder(order, quotationOptionsCount) {
  if (order.status === 'CONFIRMED') {
    return {
      allowed: true,
      code: 'OK',
      message: 'Order cancelled before production start.',
    };
  }
  if (order.status === 'IN_PRODUCTION') {
    if (quotationOptionsCount <= MAX_PRODUCTION_CANCEL_OPTIONS) {
      return {
        allowed: true,
        code: 'OK',
        message: `Order cancelled during production (${quotationOptionsCount} customized options).`,
      };
    }
    return {
      allowed: false,
      code: 'CANCELLATION_LOCKED_CUSTOM',
      message: `Orders in production with more than ${MAX_PRODUCTION_CANCEL_OPTIONS} customized options cannot be cancelled.`,
    };
  }
  if (order.status === 'CANCELLED') {
    return {
      allowed: false,
      code: 'ALREADY_CANCELLED',
      message: 'This order is already cancelled.',
    };
  }
  return {
    allowed: false,
    code: 'CANCELLATION_STAGE_LOCKED',
    message: `Orders in ${order.status} stage cannot be cancelled.`,
  };
}

export function evaluateProductionReadiness(order, financials, bomRows, materials) {
  const depositOk = financials.isDepositSatisfied;
  const blockingReasons = [];
  let blockingCode = null;

  if (!depositOk) {
    blockingCode = 'DEPOSIT_REQUIRED';
    blockingReasons.push(
      `30% deposit ($${financials.requiredDeposit.toFixed(2)}) has not been paid yet.`
    );
  }

  let bomOk = true;
  for (const bom of bomRows) {
    const material = materials.find((m) => m.material_id === bom.material_id);
    if (!material) {
      bomOk = false;
      blockingCode = blockingCode ?? 'MATERIAL_MISSING';
      blockingReasons.push(`Required material #${bom.material_id} is missing.`);
      continue;
    }
    const qtyRequired = bom.qty_required;
    const qtyOnHand = material.qty_on_hand;
    if (qtyOnHand >= qtyRequired) {
      continue;
    }
    const coveredByRestock =
      material.restock_date !== null &&
      String(material.restock_date).trim() !== '' &&
      material.restock_qty !== null &&
      material.restock_qty > 0 &&
      qtyOnHand + material.restock_qty >= qtyRequired;

    if (!coveredByRestock) {
      bomOk = false;
      blockingCode = blockingCode ?? 'MATERIAL_SHORTAGE';
      blockingReasons.push(
        `Material shortage: "${material.name}" needs ${qtyRequired} ${material.unit}, only ${qtyOnHand} ${material.unit} on hand.`
      );
    }
  }

  return {
    canStart: order.status === 'CONFIRMED' && depositOk && bomOk,
    depositOk,
    bomOk,
    blockingCode,
    blockingReasons,
  };
}

export function canMoveToReadyForDelivery(order, inspections, history) {
  if (order.status !== 'QUALITY_CHECK') {
    return {
      allowed: false,
      code: 'INVALID_STATUS',
      message: 'Order must be in QUALITY_CHECK before releasing to READY_FOR_DELIVERY.',
    };
  }

  const qcEntries = history
    .filter((h) => h.order_id === order.order_id && h.status === 'QUALITY_CHECK')
    .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime());
  const latestQcEnteredMs = qcEntries[0] ? new Date(qcEntries[0].changed_at).getTime() : 0;

  const orderInspections = inspections
    .filter((i) => i.order_id === order.order_id)
    .sort((a, b) => new Date(b.inspected_at).getTime() - new Date(a.inspected_at).getTime());
  const latest = orderInspections[0] ?? null;

  if (!latest) {
    return {
      allowed: false,
      code: 'QC_PASS_REQUIRED',
      message: 'A Quality Inspector must submit a PASS inspection first.',
    };
  }
  if (new Date(latest.inspected_at).getTime() < latestQcEnteredMs) {
    return {
      allowed: false,
      code: 'QC_REWORK_INSPECTION_REQUIRED',
      message: 'A new Quality Inspection PASS is required after returning to quality check.',
    };
  }
  if (latest.result !== 'PASS') {
    return {
      allowed: false,
      code: 'QC_FAILED',
      message: 'Latest quality inspection failed. Order must pass inspection first.',
    };
  }
  return { allowed: true, code: 'OK', message: 'Quality inspection passed.' };
}

export function canDispatchOrder(order, financials) {
  if (order.status !== 'READY_FOR_DELIVERY') {
    return {
      allowed: false,
      code: 'INVALID_STATUS',
      message: 'Order must be READY_FOR_DELIVERY before dispatch.',
    };
  }
  if (!financials.isFullyPaid) {
    return {
      allowed: false,
      code: 'BALANCE_DUE',
      message: `Remaining balance ($${financials.remainingBalance.toFixed(2)}) must be paid before dispatch.`,
    };
  }
  return { allowed: true, code: 'OK', message: 'Full payment confirmed.' };
}

export function validateProductInput(input) {
  if (!String(input.name ?? '').trim()) {
    return { code: 'INVALID_INPUT', message: 'Product name is required.' };
  }
  if (!Number.isFinite(input.base_price) || input.base_price <= 0) {
    return { code: 'INVALID_INPUT', message: 'Base price must be greater than 0.' };
  }
  if (!Number.isFinite(input.default_delivery_fee) || input.default_delivery_fee < 0) {
    return { code: 'INVALID_INPUT', message: 'Delivery fee must be 0 or greater.' };
  }
  if (!PRODUCT_CATEGORIES.includes(input.category)) {
    return { code: 'INVALID_INPUT', message: 'Invalid product category.' };
  }
  return null;
}

export function validateCustomizationOptionInput(input) {
  if (!OPTION_GROUPS.includes(input.option_group)) {
    return { code: 'INVALID_INPUT', message: 'Invalid option group.' };
  }
  if (!String(input.option_value ?? '').trim()) {
    return { code: 'INVALID_INPUT', message: 'Option value is required.' };
  }
  if (!Number.isFinite(input.extra_cost) || input.extra_cost < 0) {
    return { code: 'INVALID_INPUT', message: 'Extra cost must be 0 or greater.' };
  }
  return null;
}

export function validateMaterialStockInput(qtyOnHand) {
  if (!Number.isFinite(qtyOnHand) || qtyOnHand < 0) {
    return { code: 'INVALID_INPUT', message: 'Stock quantity cannot be negative.' };
  }
  return null;
}

export function validateRestockInput(restockQty, restockDate) {
  if (!Number.isFinite(restockQty) || restockQty <= 0) {
    return { code: 'INVALID_INPUT', message: 'Restock quantity must be greater than 0.' };
  }
  if (!String(restockDate ?? '').trim() || Number.isNaN(new Date(restockDate).getTime())) {
    return { code: 'INVALID_INPUT', message: 'A valid restock date is required.' };
  }
  return null;
}

export function validateBomInput(qtyRequired) {
  if (!Number.isFinite(qtyRequired) || qtyRequired <= 0) {
    return { code: 'INVALID_INPUT', message: 'Required material quantity must be greater than 0.' };
  }
  return null;
}

export function validateRefundAmount(amount, maxRefundable) {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { code: 'INVALID_INPUT', message: 'Refund amount must be greater than 0.' };
  }
  if (roundCurrency(amount) > roundCurrency(maxRefundable + 0.01)) {
    return {
      code: 'REFUND_EXCEEDS_NET',
      message: `Refund cannot exceed net refundable amount ($${maxRefundable.toFixed(2)}).`,
    };
  }
  return null;
}

export function calculateFifoMaterialCost(bomRows, shipments) {
  let total = 0;
  for (const bom of bomRows) {
    let remainingToCover = Number(bom.qty_required) || 0;
    if (remainingToCover <= 0) continue;

    const batches = shipments
      .filter((s) => s.material_id === bom.material_id && s.qty_remaining > 0)
      .sort((a, b) => {
        const tDiff = new Date(a.received_at).getTime() - new Date(b.received_at).getTime();
        return tDiff !== 0 ? tDiff : a.shipment_id - b.shipment_id;
      });

    let lastUnitCost = batches.length > 0 ? batches[batches.length - 1].unit_cost : 0;
    for (const batch of batches) {
      if (remainingToCover <= 0) break;
      const take = Math.min(remainingToCover, batch.qty_remaining);
      total += take * batch.unit_cost;
      remainingToCover -= take;
      lastUnitCost = batch.unit_cost;
    }
    if (remainingToCover > 0 && lastUnitCost > 0) {
      total += remainingToCover * lastUnitCost;
    }
  }
  return roundCurrency(total);
}

export function validateShipmentInput(input) {
  if (!Number.isFinite(input.materialId) || input.materialId <= 0) {
    return { code: 'INVALID_INPUT', message: 'Valid materialId is required.' };
  }
  if (!Number.isFinite(input.qtyReceived) || input.qtyReceived <= 0) {
    return { code: 'INVALID_INPUT', message: 'Shipment quantity received must be greater than 0.' };
  }
  if (!Number.isFinite(input.unitCost) || input.unitCost < 0) {
    return { code: 'INVALID_INPUT', message: 'Unit cost must be 0 or greater.' };
  }
  return null;
}
