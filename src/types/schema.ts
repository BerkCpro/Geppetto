export type Language = 'tr' | 'en';

export type OptionGroup = 'MATERIAL' | 'COLOR' | 'FINISH' | 'OTHER';

export const OPTION_GROUPS: readonly OptionGroup[] = ['MATERIAL', 'COLOR', 'FINISH', 'OTHER'] as const;

export type QuotationStatus = 'ISSUED' | 'ACCEPTED' | 'SUPERSEDED';

export type OrderStatus =
  | 'CONFIRMED'
  | 'IN_PRODUCTION'
  | 'QUALITY_CHECK'
  | 'READY_FOR_DELIVERY'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

export const ORDER_LIFECYCLE_STEPS: readonly OrderStatus[] = [
  'CONFIRMED',
  'IN_PRODUCTION',
  'QUALITY_CHECK',
  'READY_FOR_DELIVERY',
  'DISPATCHED',
  'DELIVERED',
] as const;

export type PaymentType = 'DEPOSIT' | 'BALANCE' | 'REFUND';

export type PaymentMethod = 'CARD' | 'BANK_TRANSFER';

export type InspectionResult = 'PASS' | 'FAIL';

export type StaffRole =
  | 'ADMIN'
  | 'ACCOUNTANT'
  | 'PRODUCTION_MANAGER'
  | 'QUALITY_INSPECTOR'
  | 'WAREHOUSE_OFFICER';

export const STAFF_ROLES: readonly StaffRole[] = [
  'ADMIN',
  'ACCOUNTANT',
  'PRODUCTION_MANAGER',
  'QUALITY_INSPECTOR',
  'WAREHOUSE_OFFICER',
] as const;

export type SystemRole = 'CUSTOMER' | StaffRole;

export type AppScreen =
  | 'AUTH_PROFILE'
  | 'CATALOG'
  | 'CART'
  | 'QUOTATIONS'
  | 'ORDERS'
  | 'WORKSHOP_PANEL'
  | 'ACCOUNTANT'
  | 'PRODUCTION_QC'
  | 'WAREHOUSE_ADMIN'
  | 'STAFF_PORTAL';

export type FurnitureSvgType =
  | 'dining-table'
  | 'coffee-table'
  | 'bookshelf'
  | 'wardrobe'
  | 'bed-frame'
  | 'tv-unit'
  | 'study-desk'
  | 'modular-sofa'
  | 'bespoke-console';

export type ProductCategory = 'Dining Room' | 'Study Room' | 'Bedroom' | 'Living Room';

export interface WoodPalette {
  main: string;
  light: string;
  dark: string;
  grain: string;
}

export interface Customer {
  customer_id: number;
  full_name: string;
  email: string;
  password_hash?: string;
  phone?: string | null;
  default_address?: string | null;
  created_at: string;
}

export interface StaffUser {
  staff_id: number;
  full_name: string;
  email: string;
  role: StaffRole;
  created_at: string;
}

export type AuthSession =
  | { kind: 'CUSTOMER'; customer: Customer }
  | { kind: 'STAFF'; staff: StaffUser }
  | null;

export interface Product {
  product_id: number;
  name: string;
  base_price: number;
  category: ProductCategory;
  description: string;
  svgType: FurnitureSvgType;
  default_delivery_fee: number;
  badge: string;
  isNew?: boolean;
}

export interface CustomizationOption {
  option_id: number;
  product_id: number;
  option_group: OptionGroup;
  option_value: string;
  extra_cost: number;
  swatchBg?: string;
  woodPalette?: WoodPalette;
  svgFeature?: string;
}

export interface Quotation {
  quotation_id: number;
  customer_id: number;
  product_id: number;
  revision_of: number | null;
  base_price_at_quote?: number;
  delivery_fee: number;
  material_cost_snapshot?: number | null;
  status: QuotationStatus;
  issued_at: string;
  valid_until: string;
  accepted_at: string | null;
}

export interface QuotationOption {
  quotation_id: number;
  option_id: number;
  extra_cost_at_quote?: number;
}

export interface Order {
  order_id: number;
  quotation_id: number;
  customer_id: number;
  delivery_address: string;
  status: OrderStatus;
  created_at: string;
}

export interface OrderStatusHistoryEntry {
  history_id: number;
  order_id: number;
  from_status?: OrderStatus | null;
  to_status?: OrderStatus;
  status: OrderStatus;
  changed_at: string;
  changed_by_role: SystemRole;
  note: string;
}

export interface Payment {
  payment_id: number;
  order_id: number;
  payment_type: PaymentType;
  amount: number;
  paid_at: string;
  reference_note?: string;
}

export interface QualityInspection {
  inspection_id: number;
  order_id: number;
  inspected_at: string;
  result: InspectionResult;
  notes: string;
}

export interface Material {
  material_id: number;
  name: string;
  unit: string;
  qty_on_hand: number;
  restock_qty: number | null;
  restock_date: string | null;
  low_stock_threshold: number;
}

export interface Shipment {
  shipment_id: number;
  material_id: number;
  supplier_name: string;
  unit_cost: number;
  qty_received: number;
  qty_remaining: number;
  received_at: string;
}

export interface ProductMaterial {
  product_id: number;
  material_id: number;
  qty_required: number;
}

export interface RefundPolicy {
  policy_id: number;
  from_status: OrderStatus;
  refund_percent: number;
  effective_from: string;
}

export interface IssuedDocument {
  document_id: number;
  doc_type: 'INVOICE';
  doc_year: number;
  doc_number: number;
  order_id: number;
  issued_at: string;
}

export interface GeppettoDatabase {
  customers: Customer[];
  staffUsers?: StaffUser[];
  products: Product[];
  customizationOptions: CustomizationOption[];
  quotations: Quotation[];
  quotationOptions: QuotationOption[];
  orders: Order[];
  orderStatusHistory: OrderStatusHistoryEntry[];
  payments: Payment[];
  qualityInspections: QualityInspection[];
  materials: Material[];
  shipments?: Shipment[];
  productMaterials: ProductMaterial[];
  refundPolicies?: RefundPolicy[];
  issuedDocuments?: IssuedDocument[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
  id?: number;
  code?: string;
}
