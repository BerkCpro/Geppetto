import {
  CustomizationOption,
  Material,
  OPTION_GROUPS,
  OptionGroup,
  Order,
  OrderStatusHistoryEntry,
  Payment,
  ProductMaterial,
  QualityInspection,
  Quotation,
  QuotationOption,
} from '../types/schema';
import { roundCurrency } from './format';

export const DEPOSIT_RATE = 0.3;
export const DEPOSIT_WINDOW_DAYS = 5;
export const QUOTATION_VALIDITY_DAYS = 14;
export const MAX_PRODUCTION_CANCEL_OPTIONS = 2;

export interface QuotationPricing {
  basePrice: number;
  optionsTotal: number;
  deliveryFee: number;
  totalAmount: number;
  requiredDeposit: number;
}

export function calculateQuotationPricing(
  basePrice: number,
  selectedOptions: readonly Pick<CustomizationOption, 'extra_cost'>[],
  deliveryFee: number
): QuotationPricing {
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

export interface OrderFinancials {
  totalPrice: number;
  requiredDeposit: number;
  depositPaid: number;
  balancePaid: number;
  refundTotal: number;
  grossPaid: number;
  netPaid: number;
  remainingBalance: number;
  refundableAmount: number;
  isDepositSatisfied: boolean;
  isFullyPaid: boolean;
  depositDueAt: string;
}

export function calculateOrderFinancials(
  order: Pick<Order, 'order_id' | 'created_at'>,
  pricing: QuotationPricing,
  allPayments: readonly Payment[]
): OrderFinancials {
  const orderPayments = allPayments.filter((p) => p.order_id === order.order_id);

  const depositPaid = roundCurrency(
    orderPayments
      .filter((p) => p.payment_type === 'DEPOSIT')
      .reduce((sum, p) => sum + p.amount, 0)
  );
  const balancePaid = roundCurrency(
    orderPayments
      .filter((p) => p.payment_type === 'BALANCE')
      .reduce((sum, p) => sum + p.amount, 0)
  );
  const refundTotal = roundCurrency(
    orderPayments
      .filter((p) => p.payment_type === 'REFUND')
      .reduce((sum, p) => sum + p.amount, 0)
  );

  const grossPaid = roundCurrency(depositPaid + balancePaid);
  const netPaid = roundCurrency(Math.max(0, grossPaid - refundTotal));
  const remainingBalance = roundCurrency(Math.max(0, pricing.totalAmount - grossPaid));
  const refundableAmount = roundCurrency(Math.max(0, grossPaid - refundTotal));

  const createdDate = new Date(order.created_at);
  const depositDueDate = new Date(createdDate.getTime() + DEPOSIT_WINDOW_DAYS * 24 * 60 * 60 * 1000);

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

export interface DeleteCustomerCheck {
  allowed: boolean;
  linkedQuotationsCount: number;
  linkedOrdersCount: number;
  reason: string;
}

export function canDeleteCustomer(
  customerId: number,
  quotations: readonly Quotation[],
  orders: readonly Order[]
): DeleteCustomerCheck {
  const linkedQuotationsCount = quotations.filter((q) => q.customer_id === customerId).length;
  const linkedOrdersCount = orders.filter((o) => o.customer_id === customerId).length;

  if (linkedQuotationsCount > 0 || linkedOrdersCount > 0) {
    return {
      allowed: false,
      linkedQuotationsCount,
      linkedOrdersCount,
      reason: `Blocked by ON DELETE RESTRICT: customer has ${linkedQuotationsCount} quotation(s) and ${linkedOrdersCount} order(s). Accounts linked to quotations or orders cannot be deleted.`,
    };
  }

  return {
    allowed: true,
    linkedQuotationsCount: 0,
    linkedOrdersCount: 0,
    reason: 'Account has no linked quotations or orders.',
  };
}

export interface AcceptQuotationCheck {
  allowed: boolean;
  reason: string;
}

export function canAcceptQuotation(
  quotation: Quotation,
  orders: readonly Order[],
  now: Date = new Date()
): AcceptQuotationCheck {
  const existingOrder = orders.find((o) => o.quotation_id === quotation.quotation_id);
  if (existingOrder) {
    return {
      allowed: false,
      reason: `Quotation #Q-${quotation.quotation_id} already created Order #${existingOrder.order_id} (1:1 constraint enforced).`,
    };
  }

  if (quotation.status === 'SUPERSEDED') {
    return {
      allowed: false,
      reason: `Quotation #Q-${quotation.quotation_id} has been SUPERSEDED by a newer design revision.`,
    };
  }

  if (quotation.status === 'ACCEPTED') {
    return {
      allowed: false,
      reason: `Quotation #Q-${quotation.quotation_id} has already been accepted.`,
    };
  }

  const validUntilMs = new Date(quotation.valid_until).getTime();
  if (Number.isNaN(validUntilMs) || now.getTime() > validUntilMs) {
    return {
      allowed: false,
      reason: `Quotation #Q-${quotation.quotation_id} expired on ${quotation.valid_until.slice(0, 10)}. Request a new quotation or revision.`,
    };
  }

  return {
    allowed: true,
    reason: 'Ready for acceptance.',
  };
}

/**
 * BR-07: Customers may only view and interact with their own orders.
 */
export function getCustomerOrders(orders: readonly Order[], customerId: number): Order[] {
  return orders.filter((order) => order.customer_id === customerId);
}

export function getQuotationOptionIds(
  quotationId: number,
  quotationOptions: readonly QuotationOption[]
): number[] {
  return quotationOptions
    .filter((qo) => qo.quotation_id === quotationId)
    .map((qo) => qo.option_id);
}

export interface CancelOrderCheck {
  allowed: boolean;
  reason: string;
}

/**
 * BR-08 / BR-09:
 * - Allowed when status === 'CONFIRMED'
 * - Allowed when status === 'IN_PRODUCTION' AND QuotationOptions count <= 2
 * - Blocked otherwise
 */
export function canCancelOrder(
  order: Pick<Order, 'status'>,
  quotationOptionsCount: number
): CancelOrderCheck {
  if (order.status === 'CONFIRMED') {
    return {
      allowed: true,
      reason: 'Order is CONFIRMED and can be cancelled before production starts (BR-08).',
    };
  }

  if (order.status === 'IN_PRODUCTION') {
    if (quotationOptionsCount <= MAX_PRODUCTION_CANCEL_OPTIONS) {
      return {
        allowed: true,
        reason: `Order has ${quotationOptionsCount} customized component(s) (≤ ${MAX_PRODUCTION_CANCEL_OPTIONS}), so cancellation during production is permitted (BR-08/BR-09).`,
      };
    }
    return {
      allowed: false,
      reason: `Cancellation locked (BR-09): Orders in IN_PRODUCTION with more than 2 customized components (${quotationOptionsCount} selected) cannot be cancelled.`,
    };
  }

  if (order.status === 'CANCELLED') {
    return {
      allowed: false,
      reason: 'This order is already CANCELLED.',
    };
  }

  return {
    allowed: false,
    reason: `Orders in ${order.status} stage cannot be cancelled (BR-08/BR-09 allows cancellation only in CONFIRMED, or IN_PRODUCTION with ≤ 2 customized components).`,
  };
}

export interface MaterialCheckRow {
  material: Material;
  qtyRequired: number;
  qtyOnHand: number;
  status: 'IN_STOCK' | 'COVERED_BY_RESTOCK' | 'SHORTAGE';
  deficit: number;
}

export interface ProductionReadinessCheck {
  canStart: boolean;
  depositOk: boolean;
  bomOk: boolean;
  materialChecks: MaterialCheckRow[];
  blockingReasons: string[];
}

/**
 * BR-04 & BR-05:
 * Moving CONFIRMED -> IN_PRODUCTION requires:
 * 1. 30% deposit paid (BR-04)
 * 2. Every required material in ProductMaterials has qty_on_hand >= qty_required
 *    OR a confirmed restock_date + restock_qty covering the requirement (BR-05).
 */
export function evaluateProductionReadiness(
  order: Pick<Order, 'status'>,
  financials: OrderFinancials,
  bomRows: readonly ProductMaterial[],
  materials: readonly Material[]
): ProductionReadinessCheck {
  const depositOk = financials.isDepositSatisfied;
  const blockingReasons: string[] = [];

  if (!depositOk) {
    blockingReasons.push(
      `BR-04 Deposit Required: 30% deposit (${financials.requiredDeposit.toFixed(2)}) has not been paid yet (paid: ${financials.depositPaid.toFixed(2)}).`
    );
  }

  const materialChecks: MaterialCheckRow[] = [];
  let bomOk = true;

  for (const bom of bomRows) {
    const material = materials.find((m) => m.material_id === bom.material_id);
    if (!material) {
      bomOk = false;
      blockingReasons.push(`BR-05 Missing Material Record #${bom.material_id} required by BOM.`);
      continue;
    }

    const qtyRequired = bom.qty_required;
    const qtyOnHand = material.qty_on_hand;
    const deficit = Math.max(0, roundCurrency(qtyRequired - qtyOnHand));

    if (qtyOnHand >= qtyRequired) {
      materialChecks.push({
        material,
        qtyRequired,
        qtyOnHand,
        status: 'IN_STOCK',
        deficit: 0,
      });
    } else if (
      material.restock_date !== null &&
      material.restock_date.trim() !== '' &&
      material.restock_qty !== null &&
      material.restock_qty > 0 &&
      qtyOnHand + material.restock_qty >= qtyRequired
    ) {
      materialChecks.push({
        material,
        qtyRequired,
        qtyOnHand,
        status: 'COVERED_BY_RESTOCK',
        deficit,
      });
    } else {
      bomOk = false;
      materialChecks.push({
        material,
        qtyRequired,
        qtyOnHand,
        status: 'SHORTAGE',
        deficit,
      });
      blockingReasons.push(
        `BR-05 Material Shortage: "${material.name}" needs ${qtyRequired} ${material.unit}, only ${qtyOnHand} ${material.unit} on hand with no sufficient confirmed replenishment.`
      );
    }
  }

  const canStart = order.status === 'CONFIRMED' && depositOk && bomOk;
  return {
    canStart,
    depositOk,
    bomOk,
    materialChecks,
    blockingReasons,
  };
}

export interface QualityReleaseCheck {
  allowed: boolean;
  latestPassInspection: QualityInspection | null;
  reason: string;
}

/**
 * BR-10: Moving QUALITY_CHECK -> READY_FOR_DELIVERY requires a PASS QualityInspection
 * recorded in the current QC cycle (on or after the latest QUALITY_CHECK status history entry).
 */
export function canMoveToReadyForDelivery(
  order: Pick<Order, 'order_id' | 'status'>,
  inspections: readonly QualityInspection[],
  history: readonly OrderStatusHistoryEntry[]
): QualityReleaseCheck {
  if (order.status !== 'QUALITY_CHECK') {
    return {
      allowed: false,
      latestPassInspection: null,
      reason: `Order must be in QUALITY_CHECK before releasing to READY_FOR_DELIVERY (current: ${order.status}).`,
    };
  }

  const qcEntries = history
    .filter((h) => h.order_id === order.order_id && h.status === 'QUALITY_CHECK')
    .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime());

  const latestQcEnteredMs = qcEntries[0] ? new Date(qcEntries[0].changed_at).getTime() : 0;

  const orderInspections = inspections
    .filter((i) => i.order_id === order.order_id)
    .sort((a, b) => new Date(b.inspected_at).getTime() - new Date(a.inspected_at).getTime());

  const latestInspection = orderInspections[0] ?? null;

  if (!latestInspection) {
    return {
      allowed: false,
      latestPassInspection: null,
      reason: 'BR-10 Quality Gate: A Quality Inspector must submit a PASS inspection before moving to READY_FOR_DELIVERY.',
    };
  }

  const inspectedMs = new Date(latestInspection.inspected_at).getTime();
  if (inspectedMs < latestQcEnteredMs) {
    return {
      allowed: false,
      latestPassInspection: null,
      reason: 'BR-10 Rework Inspection Required: A new Quality Inspection PASS is required after the latest return to QUALITY_CHECK.',
    };
  }

  if (latestInspection.result !== 'PASS') {
    return {
      allowed: false,
      latestPassInspection: null,
      reason: 'BR-10 Quality Gate: Latest inspection result is FAIL. Order must pass inspection first.',
    };
  }

  return {
    allowed: true,
    latestPassInspection: latestInspection,
    reason: 'Quality inspection PASSED — ready for delivery.',
  };
}

export interface DispatchCheck {
  allowed: boolean;
  reason: string;
}

/**
 * BR-11: Moving READY_FOR_DELIVERY -> DISPATCHED is blocked if remainingBalance > 0.
 */
export function canDispatchOrder(
  order: Pick<Order, 'status'>,
  financials: OrderFinancials
): DispatchCheck {
  if (order.status !== 'READY_FOR_DELIVERY') {
    return {
      allowed: false,
      reason: `Order must be READY_FOR_DELIVERY before dispatch (current: ${order.status}).`,
    };
  }

  if (!financials.isFullyPaid) {
    return {
      allowed: false,
      reason: `BR-11 Balance Due: Dispatch blocked while remaining balance is $${financials.remainingBalance.toFixed(2)}. Customer must pay the remaining balance first.`,
    };
  }

  return {
    allowed: true,
    reason: 'Full payment confirmed — cleared for dispatch.',
  };
}

/* ============================================================
   DB CHECK & CONSTRAINT VALIDATORS
   ============================================================ */

export function isValidOptionGroup(group: string): group is OptionGroup {
  return (OPTION_GROUPS as readonly string[]).includes(group);
}

export function validateProductInput(input: {
  name: string;
  base_price: number;
  default_delivery_fee: number;
}): string | null {
  if (!input.name.trim()) return 'Product name is required.';
  if (!Number.isFinite(input.base_price) || input.base_price <= 0) {
    return 'base_price must be strictly positive (> 0) per DB constraint.';
  }
  if (!Number.isFinite(input.default_delivery_fee) || input.default_delivery_fee < 0) {
    return 'default_delivery_fee must be >= 0.';
  }
  return null;
}

export function validateCustomizationOptionInput(input: {
  option_group: string;
  option_value: string;
  extra_cost: number;
}): string | null {
  if (!isValidOptionGroup(input.option_group)) {
    return `Invalid option_group "${input.option_group}". Allowed ENUM values: MATERIAL, COLOR, FINISH, OTHER.`;
  }
  if (!input.option_value.trim()) return 'Option value is required.';
  if (!Number.isFinite(input.extra_cost) || input.extra_cost < 0) {
    return 'extra_cost must be non-negative (>= 0).';
  }
  return null;
}

export function validateMaterialStockInput(qtyOnHand: number): string | null {
  if (!Number.isFinite(qtyOnHand) || qtyOnHand < 0) {
    return 'qty_on_hand cannot be negative (CHECK qty_on_hand >= 0).';
  }
  return null;
}

export function validateRestockInput(restockQty: number, restockDate: string): string | null {
  if (!Number.isFinite(restockQty) || restockQty <= 0) {
    return 'restock_qty must be greater than 0.';
  }
  if (!restockDate.trim() || Number.isNaN(new Date(restockDate).getTime())) {
    return 'A valid restock_date is required.';
  }
  return null;
}

export function validateBomInput(qtyRequired: number): string | null {
  if (!Number.isFinite(qtyRequired) || qtyRequired <= 0) {
    return 'qty_required must be strictly positive (> 0).';
  }
  return null;
}

export function validateRefundAmount(amount: number, maxRefundable: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Refund amount must be greater than $0.00.';
  }
  if (roundCurrency(amount) > roundCurrency(maxRefundable + 0.01)) {
    return `Refund cannot exceed net refundable payments ($${maxRefundable.toFixed(2)}).`;
  }
  return null;
}
