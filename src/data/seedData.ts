import {
  CustomizationOption,
  GeppettoDatabase,
  Material,
  Order,
  OrderStatusHistoryEntry,
  Payment,
  Product,
  ProductMaterial,
  QualityInspection,
  Quotation,
  QuotationOption,
  WoodPalette,
} from '../types/schema';
import { calculateQuotationPricing } from '../utils/businessRules';
import { hashPasswordSync, roundCurrency } from '../utils/format';

function daysOffsetIso(daysDelta: number, hoursDelta = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysDelta);
  d.setUTCHours(d.getUTCHours() + hoursDelta);
  return d.toISOString();
}

const OAK_PALETTE: WoodPalette = {
  main: '#C49A6C',
  light: '#D9B58C',
  dark: '#9C7449',
  grain: '#8C643B',
};

const WALNUT_PALETTE: WoodPalette = {
  main: '#6E4A30',
  light: '#8A6042',
  dark: '#4D321F',
  grain: '#3E2616',
};

const BIRCH_PALETTE: WoodPalette = {
  main: '#E3CFAF',
  light: '#F0E2CA',
  dark: '#C4AD89',
  grain: '#B59B74',
};

const CHARCOAL_PALETTE: WoodPalette = {
  main: '#2E2F31',
  light: '#45474A',
  dark: '#1C1D1E',
  grain: '#141516',
};

const ANTHRACITE_PALETTE: WoodPalette = {
  main: '#4B5057',
  light: '#646A73',
  dark: '#35393E',
  grain: '#2C3034',
};

export function createSeedDatabase(): GeppettoDatabase {
  const demoHash = hashPasswordSync('geppetto123');

  const customers = [
    {
      customer_id: 1,
      full_name: 'Elena Vance',
      email: 'elena.vance@geppetto.demo',
      password_hash: demoHash,
      created_at: daysOffsetIso(-45),
    },
    {
      customer_id: 2,
      full_name: 'Marcus Thorne',
      email: 'marcus.thorne@geppetto.demo',
      password_hash: demoHash,
      created_at: daysOffsetIso(-38),
    },
    {
      customer_id: 3,
      full_name: 'Clara Lindqvist',
      email: 'clara.lindqvist@geppetto.demo',
      password_hash: demoHash,
      created_at: daysOffsetIso(-12),
    },
  ];

  const products: Product[] = [
    {
      product_id: 1,
      name: 'Natural Oak Dining Table',
      base_price: 1250.0,
      category: 'Dining Room',
      description:
        'Handcrafted solid timber tabletop with tapered joinery legs. Ideal for warm, architectural dining spaces.',
      svgType: 'dining-table',
      default_delivery_fee: 120.0,
      badge: 'Customizable',
      isNew: true,
    },
    {
      product_id: 2,
      name: 'Modular Open Bookshelf',
      base_price: 680.0,
      category: 'Study Room',
      description:
        'Airy architectural shelving frame with cross-braced joinery and optional enclosed lower cabinet.',
      svgType: 'bookshelf',
      default_delivery_fee: 90.0,
      badge: 'Modular Shelving',
      isNew: false,
    },
    {
      product_id: 3,
      name: 'Multi-Purpose Wardrobe',
      base_price: 1890.0,
      category: 'Bedroom',
      description:
        'Generous three-bay bespoke wardrobe crafted from kiln-dried hardwood with silent hardware upgrades.',
      svgType: 'wardrobe',
      default_delivery_fee: 160.0,
      badge: 'Bay & Mirror Spec',
      isNew: true,
    },
    {
      product_id: 4,
      name: 'Retro Slatted TV Unit',
      base_price: 890.0,
      category: 'Living Room',
      description:
        'Scandinavian low-profile media console featuring warm timber doors, open centerpiece bay, and concealed routing.',
      svgType: 'tv-unit',
      default_delivery_fee: 95.0,
      badge: 'Timber & Finish',
      isNew: false,
    },
    {
      product_id: 5,
      name: 'Minimalist Study Desk',
      base_price: 760.0,
      category: 'Study Room',
      description:
        'Ergonomic solid-surface studio desk with integrated pencil tray and optional under-mount drawer pedestal.',
      svgType: 'study-desk',
      default_delivery_fee: 85.0,
      badge: 'Workspace Spec',
      isNew: true,
    },
    {
      product_id: 6,
      name: 'Modular Wooden-Base Sofa',
      base_price: 2450.0,
      category: 'Living Room',
      description:
        'Deep upholstered cushions resting on an exposed solid timber plinth with custom leg and chaise configurations.',
      svgType: 'modular-sofa',
      default_delivery_fee: 180.0,
      badge: 'Plinth & Fabric',
      isNew: false,
    },
  ];

  const customizationOptions: CustomizationOption[] = [
    // Product 1: Natural Oak Dining Table (101 - 108)
    {
      option_id: 101,
      product_id: 1,
      option_group: 'MATERIAL',
      option_value: 'European White Oak',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 102,
      product_id: 1,
      option_group: 'MATERIAL',
      option_value: 'American Black Walnut',
      extra_cost: 280.0,
      swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)',
      woodPalette: WALNUT_PALETTE,
    },
    {
      option_id: 103,
      product_id: 1,
      option_group: 'COLOR',
      option_value: 'Natural Honey Stain',
      extra_cost: 0.0,
      swatchBg: '#C49A6C',
    },
    {
      option_id: 104,
      product_id: 1,
      option_group: 'COLOR',
      option_value: 'Smoked Espresso Tint',
      extra_cost: 95.0,
      swatchBg: '#4D321F',
      woodPalette: WALNUT_PALETTE,
    },
    {
      option_id: 105,
      product_id: 1,
      option_group: 'FINISH',
      option_value: 'Raw Matte Wax',
      extra_cost: 0.0,
    },
    {
      option_id: 106,
      product_id: 1,
      option_group: 'FINISH',
      option_value: 'Waterproof Natural Oil Seal',
      extra_cost: 110.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 107,
      product_id: 1,
      option_group: 'OTHER',
      option_value: 'Butterfly Extension Leaf (+40 cm)',
      extra_cost: 320.0,
      svgFeature: 'extension',
    },
    {
      option_id: 108,
      product_id: 1,
      option_group: 'OTHER',
      option_value: 'Matte Black Steel Legs',
      extra_cost: 185.0,
      svgFeature: 'metal-legs',
    },

    // Product 2: Modular Open Bookshelf (201 - 208)
    {
      option_id: 201,
      product_id: 2,
      option_group: 'MATERIAL',
      option_value: 'Baltic Birch & Oak Veneer',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)',
      woodPalette: BIRCH_PALETTE,
    },
    {
      option_id: 202,
      product_id: 2,
      option_group: 'MATERIAL',
      option_value: 'Solid European Oak',
      extra_cost: 210.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 203,
      product_id: 2,
      option_group: 'COLOR',
      option_value: 'Warm Sand Tone',
      extra_cost: 0.0,
      swatchBg: '#E3CFAF',
    },
    {
      option_id: 204,
      product_id: 2,
      option_group: 'COLOR',
      option_value: 'Anthracite Matte Lacquer',
      extra_cost: 130.0,
      swatchBg: '#4B5057',
      woodPalette: ANTHRACITE_PALETTE,
    },
    {
      option_id: 205,
      product_id: 2,
      option_group: 'FINISH',
      option_value: 'Satin Beeswax',
      extra_cost: 0.0,
    },
    {
      option_id: 206,
      product_id: 2,
      option_group: 'FINISH',
      option_value: 'UV Satin Varnish',
      extra_cost: 75.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 207,
      product_id: 2,
      option_group: 'OTHER',
      option_value: 'Extra Solid Timber Shelf (+1 Tier)',
      extra_cost: 95.0,
      svgFeature: 'extra-shelf',
    },
    {
      option_id: 208,
      product_id: 2,
      option_group: 'OTHER',
      option_value: 'Lower Double-Door Cabinet Module',
      extra_cost: 240.0,
      svgFeature: 'bottom-cabinet',
    },

    // Product 3: Multi-Purpose Wardrobe (301 - 308)
    {
      option_id: 301,
      product_id: 3,
      option_group: 'MATERIAL',
      option_value: 'European White Oak',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 302,
      product_id: 3,
      option_group: 'MATERIAL',
      option_value: 'American Black Walnut',
      extra_cost: 420.0,
      swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)',
      woodPalette: WALNUT_PALETTE,
    },
    {
      option_id: 303,
      product_id: 3,
      option_group: 'COLOR',
      option_value: 'Clear Natural Grain',
      extra_cost: 0.0,
      swatchBg: '#C49A6C',
    },
    {
      option_id: 304,
      product_id: 3,
      option_group: 'COLOR',
      option_value: 'Charcoal Ebonized Ash',
      extra_cost: 190.0,
      swatchBg: '#2E2F31',
      woodPalette: CHARCOAL_PALETTE,
    },
    {
      option_id: 305,
      product_id: 3,
      option_group: 'FINISH',
      option_value: 'Hand-Rubbed Matte Oil',
      extra_cost: 0.0,
    },
    {
      option_id: 306,
      product_id: 3,
      option_group: 'FINISH',
      option_value: 'High-Durability Silk Lacquer',
      extra_cost: 150.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 307,
      product_id: 3,
      option_group: 'OTHER',
      option_value: 'Center Full-Height Beveled Mirror',
      extra_cost: 260.0,
      svgFeature: 'mirror-door',
    },
    {
      option_id: 308,
      product_id: 3,
      option_group: 'OTHER',
      option_value: 'Soft-Close Hinge & 3-Drawer Bay',
      extra_cost: 310.0,
      svgFeature: 'extra-drawer',
    },

    // Product 4: Retro Slatted TV Unit (401 - 408)
    {
      option_id: 401,
      product_id: 4,
      option_group: 'MATERIAL',
      option_value: 'European White Oak',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 402,
      product_id: 4,
      option_group: 'MATERIAL',
      option_value: 'American Black Walnut',
      extra_cost: 220.0,
      swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)',
      woodPalette: WALNUT_PALETTE,
    },
    {
      option_id: 403,
      product_id: 4,
      option_group: 'COLOR',
      option_value: 'Golden Natural Tone',
      extra_cost: 0.0,
      swatchBg: '#C49A6C',
    },
    {
      option_id: 404,
      product_id: 4,
      option_group: 'COLOR',
      option_value: 'Nordic Pale Birch Wash',
      extra_cost: 65.0,
      swatchBg: '#E3CFAF',
      woodPalette: BIRCH_PALETTE,
    },
    {
      option_id: 405,
      product_id: 4,
      option_group: 'FINISH',
      option_value: 'Matte Hardwax Oil',
      extra_cost: 0.0,
    },
    {
      option_id: 406,
      product_id: 4,
      option_group: 'FINISH',
      option_value: 'Semi-Gloss Danish Oil',
      extra_cost: 80.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 407,
      product_id: 4,
      option_group: 'OTHER',
      option_value: 'Concealed Cable Routing & Grommet',
      extra_cost: 65.0,
      svgFeature: 'cable-channel',
    },
    {
      option_id: 408,
      product_id: 4,
      option_group: 'OTHER',
      option_value: 'Matte Black Steel Hairpin Frame',
      extra_cost: 140.0,
      svgFeature: 'metal-legs',
    },

    // Product 5: Minimalist Study Desk (501 - 508)
    {
      option_id: 501,
      product_id: 5,
      option_group: 'MATERIAL',
      option_value: 'European White Oak',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 502,
      product_id: 5,
      option_group: 'MATERIAL',
      option_value: 'Light Scandinavian Birch',
      extra_cost: 85.0,
      swatchBg: 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)',
      woodPalette: BIRCH_PALETTE,
    },
    {
      option_id: 503,
      product_id: 5,
      option_group: 'COLOR',
      option_value: 'Natural Clear Oil',
      extra_cost: 0.0,
      swatchBg: '#C49A6C',
    },
    {
      option_id: 504,
      product_id: 5,
      option_group: 'COLOR',
      option_value: 'Matte Black Ash Stain',
      extra_cost: 110.0,
      swatchBg: '#2E2F31',
      woodPalette: CHARCOAL_PALETTE,
    },
    {
      option_id: 505,
      product_id: 5,
      option_group: 'FINISH',
      option_value: 'Velvet Matte Seal',
      extra_cost: 0.0,
    },
    {
      option_id: 506,
      product_id: 5,
      option_group: 'FINISH',
      option_value: 'Scratch-Resistant Polyurethane',
      extra_cost: 90.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 507,
      product_id: 5,
      option_group: 'OTHER',
      option_value: '2-Drawer Suspended Pedestal',
      extra_cost: 215.0,
      svgFeature: 'extra-drawer',
    },
    {
      option_id: 508,
      product_id: 5,
      option_group: 'OTHER',
      option_value: 'Integrated Power & Cable Tray',
      extra_cost: 95.0,
      svgFeature: 'cable-channel',
    },

    // Product 6: Modular Wooden-Base Sofa (601 - 608)
    {
      option_id: 601,
      product_id: 6,
      option_group: 'MATERIAL',
      option_value: 'European White Oak Plinth',
      extra_cost: 0.0,
      swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)',
      woodPalette: OAK_PALETTE,
    },
    {
      option_id: 602,
      product_id: 6,
      option_group: 'MATERIAL',
      option_value: 'American Black Walnut Plinth',
      extra_cost: 340.0,
      swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)',
      woodPalette: WALNUT_PALETTE,
    },
    {
      option_id: 603,
      product_id: 6,
      option_group: 'COLOR',
      option_value: 'Warm Oatmeal Boucle',
      extra_cost: 0.0,
      swatchBg: '#F4F1EA',
    },
    {
      option_id: 604,
      product_id: 6,
      option_group: 'COLOR',
      option_value: 'Organic Sand Belgian Linen',
      extra_cost: 240.0,
      swatchBg: '#E6DEC8',
      svgFeature: 'linen-fabric',
    },
    {
      option_id: 605,
      product_id: 6,
      option_group: 'FINISH',
      option_value: 'Natural Beeswax Base Polish',
      extra_cost: 0.0,
    },
    {
      option_id: 606,
      product_id: 6,
      option_group: 'FINISH',
      option_value: 'Moisture-Shield Timber Oil',
      extra_cost: 120.0,
      svgFeature: 'natural-oil',
    },
    {
      option_id: 607,
      product_id: 6,
      option_group: 'OTHER',
      option_value: 'Chaise Lounge Ottoman Module',
      extra_cost: 480.0,
      svgFeature: 'ottoman-module',
    },
    {
      option_id: 608,
      product_id: 6,
      option_group: 'OTHER',
      option_value: 'Matte Black Architectural Legs',
      extra_cost: 165.0,
      svgFeature: 'metal-legs',
    },
  ];

  const materials: Material[] = [
    {
      material_id: 1,
      name: 'European White Oak Plank',
      unit: 'board-ft',
      qty_on_hand: 140,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 30,
    },
    {
      material_id: 2,
      name: 'American Black Walnut Timber',
      unit: 'board-ft',
      qty_on_hand: 4,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 20,
    },
    {
      material_id: 3,
      name: 'Baltic Birch Plywood',
      unit: 'sheet',
      qty_on_hand: 6,
      restock_qty: 25,
      restock_date: daysOffsetIso(6).slice(0, 10),
      low_stock_threshold: 12,
    },
    {
      material_id: 4,
      name: 'Natural Linseed Wood Oil',
      unit: 'liter',
      qty_on_hand: 32,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 10,
    },
    {
      material_id: 5,
      name: 'Matte Black Steel Hardware Kit',
      unit: 'set',
      qty_on_hand: 18,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 8,
    },
    {
      material_id: 6,
      name: 'Soft-Close Concealed Hinge Pack',
      unit: 'set',
      qty_on_hand: 40,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 10,
    },
    {
      material_id: 7,
      name: 'Beveled Mirror Glass Panel',
      unit: 'panel',
      qty_on_hand: 9,
      restock_qty: 12,
      restock_date: daysOffsetIso(8).slice(0, 10),
      low_stock_threshold: 10,
    },
    {
      material_id: 8,
      name: 'Natural Linen Upholstery Fabric',
      unit: 'meter',
      qty_on_hand: 55,
      restock_qty: null,
      restock_date: null,
      low_stock_threshold: 15,
    },
  ];

  const productMaterials: ProductMaterial[] = [
    // Product 1: Natural Oak Dining Table
    { product_id: 1, material_id: 1, qty_required: 24 },
    { product_id: 1, material_id: 4, qty_required: 2 },
    { product_id: 1, material_id: 5, qty_required: 1 },
    // Product 2: Modular Open Bookshelf
    { product_id: 2, material_id: 3, qty_required: 8 },
    { product_id: 2, material_id: 4, qty_required: 1 },
    // Product 3: Multi-Purpose Wardrobe (needs 18 Walnut -> triggers BR-05 shortage on Order #202!)
    { product_id: 3, material_id: 2, qty_required: 18 },
    { product_id: 3, material_id: 6, qty_required: 6 },
    { product_id: 3, material_id: 4, qty_required: 3 },
    // Product 4: Retro Slatted TV Unit
    { product_id: 4, material_id: 1, qty_required: 14 },
    { product_id: 4, material_id: 6, qty_required: 2 },
    // Product 5: Minimalist Study Desk
    { product_id: 5, material_id: 1, qty_required: 12 },
    { product_id: 5, material_id: 4, qty_required: 1 },
    // Product 6: Modular Wooden-Base Sofa
    { product_id: 6, material_id: 1, qty_required: 16 },
    { product_id: 6, material_id: 8, qty_required: 12 },
  ];

  const quotations: Quotation[] = [
    {
      quotation_id: 101,
      customer_id: 1,
      product_id: 1,
      revision_of: null,
      delivery_fee: 120.0,
      status: 'SUPERSEDED',
      issued_at: daysOffsetIso(-12),
      valid_until: daysOffsetIso(2),
      accepted_at: null,
    },
    {
      quotation_id: 102,
      customer_id: 1,
      product_id: 1,
      revision_of: 101,
      delivery_fee: 100.0,
      status: 'ISSUED',
      issued_at: daysOffsetIso(-2),
      valid_until: daysOffsetIso(12),
      accepted_at: null,
    },
    {
      quotation_id: 103,
      customer_id: 1,
      product_id: 2,
      revision_of: null,
      delivery_fee: 90.0,
      status: 'ISSUED',
      issued_at: daysOffsetIso(-18),
      valid_until: daysOffsetIso(-3),
      accepted_at: null,
    },
    {
      quotation_id: 104,
      customer_id: 1,
      product_id: 5,
      revision_of: null,
      delivery_fee: 85.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-4),
      valid_until: daysOffsetIso(10),
      accepted_at: daysOffsetIso(-1),
    },
    {
      quotation_id: 105,
      customer_id: 1,
      product_id: 3,
      revision_of: null,
      delivery_fee: 160.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-6),
      valid_until: daysOffsetIso(8),
      accepted_at: daysOffsetIso(-3),
    },
    {
      quotation_id: 106,
      customer_id: 1,
      product_id: 4,
      revision_of: null,
      delivery_fee: 95.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-9),
      valid_until: daysOffsetIso(5),
      accepted_at: daysOffsetIso(-6),
    },
    {
      quotation_id: 107,
      customer_id: 1,
      product_id: 6,
      revision_of: null,
      delivery_fee: 180.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-10),
      valid_until: daysOffsetIso(4),
      accepted_at: daysOffsetIso(-7),
    },
    {
      quotation_id: 108,
      customer_id: 1,
      product_id: 1,
      revision_of: null,
      delivery_fee: 120.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-14),
      valid_until: daysOffsetIso(0),
      accepted_at: daysOffsetIso(-11),
    },
    {
      quotation_id: 109,
      customer_id: 1,
      product_id: 2,
      revision_of: null,
      delivery_fee: 90.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-16),
      valid_until: daysOffsetIso(-2),
      accepted_at: daysOffsetIso(-13),
    },
    {
      quotation_id: 110,
      customer_id: 1,
      product_id: 5,
      revision_of: null,
      delivery_fee: 85.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-11),
      valid_until: daysOffsetIso(3),
      accepted_at: daysOffsetIso(-8),
    },
    {
      quotation_id: 111,
      customer_id: 2,
      product_id: 1,
      revision_of: null,
      delivery_fee: 120.0,
      status: 'ACCEPTED',
      issued_at: daysOffsetIso(-24),
      valid_until: daysOffsetIso(-10),
      accepted_at: daysOffsetIso(-21),
    },
  ];

  const quotationOptions: QuotationOption[] = [
    // Q-101
    { quotation_id: 101, option_id: 101 },
    { quotation_id: 101, option_id: 105 },
    // Q-102 (Revision of Q-101)
    { quotation_id: 102, option_id: 102 },
    { quotation_id: 102, option_id: 106 },
    { quotation_id: 102, option_id: 107 },
    // Q-103 (Expired quote)
    { quotation_id: 103, option_id: 201 },
    { quotation_id: 103, option_id: 207 },
    // Q-104 -> Order 201 (CONFIRMED, Deposit unpaid)
    { quotation_id: 104, option_id: 501 },
    { quotation_id: 104, option_id: 508 },
    // Q-105 -> Order 202 (CONFIRMED, Walnut shortage)
    { quotation_id: 105, option_id: 302 },
    { quotation_id: 105, option_id: 306 },
    { quotation_id: 105, option_id: 307 },
    // Q-106 -> Order 203 (IN_PRODUCTION, <= 2 options: cancellable BR-08)
    { quotation_id: 106, option_id: 401 },
    { quotation_id: 106, option_id: 407 },
    // Q-107 -> Order 204 (IN_PRODUCTION, 4 options: locked BR-09)
    { quotation_id: 107, option_id: 602 },
    { quotation_id: 107, option_id: 604 },
    { quotation_id: 107, option_id: 606 },
    { quotation_id: 107, option_id: 607 },
    // Q-108 -> Order 205 (QUALITY_CHECK)
    { quotation_id: 108, option_id: 102 },
    { quotation_id: 108, option_id: 106 },
    { quotation_id: 108, option_id: 108 },
    // Q-109 -> Order 206 (READY_FOR_DELIVERY, balance unpaid BR-11)
    { quotation_id: 109, option_id: 202 },
    { quotation_id: 109, option_id: 208 },
    // Q-110 -> Order 207 (CANCELLED, awaiting REFUND)
    { quotation_id: 110, option_id: 504 },
    // Q-111 -> Order 208 (Marcus Thorne DELIVERED)
    { quotation_id: 111, option_id: 101 },
    { quotation_id: 111, option_id: 107 },
  ];

  const orders: Order[] = [
    {
      order_id: 201,
      quotation_id: 104,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'CONFIRMED',
      created_at: daysOffsetIso(-1),
    },
    {
      order_id: 202,
      quotation_id: 105,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'CONFIRMED',
      created_at: daysOffsetIso(-3),
    },
    {
      order_id: 203,
      quotation_id: 106,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'IN_PRODUCTION',
      created_at: daysOffsetIso(-6),
    },
    {
      order_id: 204,
      quotation_id: 107,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'IN_PRODUCTION',
      created_at: daysOffsetIso(-7),
    },
    {
      order_id: 205,
      quotation_id: 108,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'QUALITY_CHECK',
      created_at: daysOffsetIso(-11),
    },
    {
      order_id: 206,
      quotation_id: 109,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'READY_FOR_DELIVERY',
      created_at: daysOffsetIso(-13),
    },
    {
      order_id: 207,
      quotation_id: 110,
      customer_id: 1,
      delivery_address: '412 Cedar Ridge Terrace, Apt 4B, Portland, OR 97205',
      status: 'CANCELLED',
      created_at: daysOffsetIso(-8),
    },
    {
      order_id: 208,
      quotation_id: 111,
      customer_id: 2,
      delivery_address: '890 Timberline Way, Suite 12, Seattle, WA 98101',
      status: 'DELIVERED',
      created_at: daysOffsetIso(-21),
    },
  ];

  // Helper to compute exact dynamic 30% deposit & 70% balance for seeded payments
  const pricingForQuote = (qId: number) => {
    const q = quotations.find((item) => item.quotation_id === qId)!;
    const p = products.find((item) => item.product_id === q.product_id)!;
    const opts = quotationOptions
      .filter((qo) => qo.quotation_id === qId)
      .map((qo) => customizationOptions.find((o) => o.option_id === qo.option_id)!)
      .filter(Boolean);
    return calculateQuotationPricing(p.base_price, opts, q.delivery_fee);
  };

  const p105 = pricingForQuote(105);
  const p106 = pricingForQuote(106);
  const p107 = pricingForQuote(107);
  const p108 = pricingForQuote(108);
  const p109 = pricingForQuote(109);
  const p110 = pricingForQuote(110);
  const p111 = pricingForQuote(111);

  const payments: Payment[] = [
    // Order 201 intentionally has NO deposit yet (tests BR-04)
    {
      payment_id: 301,
      order_id: 202,
      payment_type: 'DEPOSIT',
      amount: p105.requiredDeposit,
      paid_at: daysOffsetIso(-2, -18),
      reference_note: '30% initial workshop deposit',
    },
    {
      payment_id: 302,
      order_id: 203,
      payment_type: 'DEPOSIT',
      amount: p106.requiredDeposit,
      paid_at: daysOffsetIso(-5, -14),
      reference_note: '30% initial workshop deposit',
    },
    {
      payment_id: 303,
      order_id: 204,
      payment_type: 'DEPOSIT',
      amount: p107.requiredDeposit,
      paid_at: daysOffsetIso(-6, -12),
      reference_note: '30% initial workshop deposit',
    },
    {
      payment_id: 304,
      order_id: 205,
      payment_type: 'DEPOSIT',
      amount: p108.requiredDeposit,
      paid_at: daysOffsetIso(-10, -10),
      reference_note: '30% initial workshop deposit',
    },
    {
      payment_id: 305,
      order_id: 206,
      payment_type: 'DEPOSIT',
      amount: p109.requiredDeposit,
      paid_at: daysOffsetIso(-12, -16),
      reference_note: '30% initial workshop deposit',
    },
    // Order 206 intentionally leaves 70% BALANCE unpaid (tests BR-11)
    {
      payment_id: 306,
      order_id: 207,
      payment_type: 'DEPOSIT',
      amount: p110.requiredDeposit,
      paid_at: daysOffsetIso(-7, -15),
      reference_note: '30% initial workshop deposit (pending refund)',
    },
    {
      payment_id: 307,
      order_id: 208,
      payment_type: 'DEPOSIT',
      amount: p111.requiredDeposit,
      paid_at: daysOffsetIso(-20, -10),
      reference_note: '30% initial workshop deposit',
    },
    {
      payment_id: 308,
      order_id: 208,
      payment_type: 'BALANCE',
      amount: roundCurrency(p111.totalAmount - p111.requiredDeposit),
      paid_at: daysOffsetIso(-15, -8),
      reference_note: 'Remaining 70% balance settled prior to dispatch',
    },
  ];

  const orderStatusHistory: OrderStatusHistoryEntry[] = [
    // Order 201
    {
      history_id: 401,
      order_id: 201,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-1),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-104 accepted; awaiting 30% deposit within 5 days.',
    },
    // Order 202
    {
      history_id: 402,
      order_id: 202,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-3),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-105 accepted; 30% deposit received.',
    },
    // Order 203
    {
      history_id: 403,
      order_id: 203,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-6),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-106 accepted.',
    },
    {
      history_id: 404,
      order_id: 203,
      status: 'IN_PRODUCTION',
      changed_at: daysOffsetIso(-5),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Deposit & BOM verified; milling oak panels.',
    },
    // Order 204
    {
      history_id: 405,
      order_id: 204,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-7),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-107 accepted.',
    },
    {
      history_id: 406,
      order_id: 204,
      status: 'IN_PRODUCTION',
      changed_at: daysOffsetIso(-6),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Walnut plinth framing & upholstery underway.',
    },
    // Order 205
    {
      history_id: 407,
      order_id: 205,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-11),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-108 accepted.',
    },
    {
      history_id: 408,
      order_id: 205,
      status: 'IN_PRODUCTION',
      changed_at: daysOffsetIso(-10),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Tabletop joinery and steel leg assembly started.',
    },
    {
      history_id: 409,
      order_id: 205,
      status: 'QUALITY_CHECK',
      changed_at: daysOffsetIso(-1, -4),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Submitted to Quality Inspection station.',
    },
    // Order 206
    {
      history_id: 410,
      order_id: 206,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-13),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-109 accepted.',
    },
    {
      history_id: 411,
      order_id: 206,
      status: 'IN_PRODUCTION',
      changed_at: daysOffsetIso(-12),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Birch stock + confirmed restock approved for joinery.',
    },
    {
      history_id: 412,
      order_id: 206,
      status: 'QUALITY_CHECK',
      changed_at: daysOffsetIso(-5),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Completed assembly; awaiting QC inspection.',
    },
    {
      history_id: 413,
      order_id: 206,
      status: 'READY_FOR_DELIVERY',
      changed_at: daysOffsetIso(-4),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Quality inspection PASSED; staged for dispatch once balance settles.',
    },
    // Order 207
    {
      history_id: 414,
      order_id: 207,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-8),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-110 accepted.',
    },
    {
      history_id: 415,
      order_id: 207,
      status: 'CANCELLED',
      changed_at: daysOffsetIso(-6),
      changed_by_role: 'CUSTOMER',
      note: 'Cancelled by customer prior to production (BR-08). Pending deposit refund.',
    },
    // Order 208 (Marcus Thorne)
    {
      history_id: 416,
      order_id: 208,
      status: 'CONFIRMED',
      changed_at: daysOffsetIso(-21),
      changed_by_role: 'CUSTOMER',
      note: 'Quotation #Q-111 accepted.',
    },
    {
      history_id: 417,
      order_id: 208,
      status: 'IN_PRODUCTION',
      changed_at: daysOffsetIso(-20),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Oak extension table craftsmanship begun.',
    },
    {
      history_id: 418,
      order_id: 208,
      status: 'QUALITY_CHECK',
      changed_at: daysOffsetIso(-16),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Entered final QC booth.',
    },
    {
      history_id: 419,
      order_id: 208,
      status: 'READY_FOR_DELIVERY',
      changed_at: daysOffsetIso(-15),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Passed inspection cleanly.',
    },
    {
      history_id: 420,
      order_id: 208,
      status: 'DISPATCHED',
      changed_at: daysOffsetIso(-14),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Remaining balance confirmed; dispatched via white-glove carrier.',
    },
    {
      history_id: 421,
      order_id: 208,
      status: 'DELIVERED',
      changed_at: daysOffsetIso(-12),
      changed_by_role: 'PRODUCTION_MANAGER',
      note: 'Delivered and installed in Seattle showroom residence.',
    },
  ];

  const qualityInspections: QualityInspection[] = [
    {
      inspection_id: 501,
      order_id: 206,
      inspected_at: daysOffsetIso(-4, -2),
      result: 'PASS',
      notes: 'All solid oak shelves, UV satin finish, and lower cabinet door alignment verified.',
    },
    {
      inspection_id: 502,
      order_id: 208,
      inspected_at: daysOffsetIso(-15, -3),
      result: 'PASS',
      notes: 'Butterfly extension slides smoothly; wax seal uniform across tabletop.',
    },
  ];

  return {
    customers,
    products,
    customizationOptions,
    quotations,
    quotationOptions,
    orders,
    orderStatusHistory,
    payments,
    qualityInspections,
    materials,
    productMaterials,
  };
}
