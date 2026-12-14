import {
  CustomizationOption,
  GeppettoDatabase,
  Product,
  WoodPalette,
} from '../types/schema';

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

const PUBLIC_PRODUCTS: Product[] = [
  {
    product_id: 1,
    name: 'Natural Oak Dining Table',
    base_price: 31250.0,
    category: 'Dining Room',
    description:
      'Handcrafted solid timber tabletop with tapered joinery legs. Ideal for warm, architectural dining spaces.',
    svgType: 'dining-table',
    default_delivery_fee: 1000.0,
    badge: 'Customizable',
    isNew: true,
  },
  {
    product_id: 2,
    name: 'Modular Open Bookshelf',
    base_price: 17000.0,
    category: 'Study Room',
    description:
      'Airy architectural shelving frame with cross-braced joinery and optional enclosed lower cabinet.',
    svgType: 'bookshelf',
    default_delivery_fee: 1000.0,
    badge: 'Modular Shelving',
    isNew: false,
  },
  {
    product_id: 3,
    name: 'Multi-Purpose Wardrobe',
    base_price: 47250.0,
    category: 'Bedroom',
    description:
      'Generous three-bay bespoke wardrobe crafted from kiln-dried hardwood with silent hardware upgrades.',
    svgType: 'wardrobe',
    default_delivery_fee: 1000.0,
    badge: 'Bay & Mirror Spec',
    isNew: true,
  },
  {
    product_id: 4,
    name: 'Retro Slatted TV Unit',
    base_price: 22250.0,
    category: 'Living Room',
    description:
      'Scandinavian low-profile media console featuring warm timber doors, open centerpiece bay, and concealed routing.',
    svgType: 'tv-unit',
    default_delivery_fee: 1000.0,
    badge: 'Timber & Finish',
    isNew: false,
  },
  {
    product_id: 5,
    name: 'Minimalist Study Desk',
    base_price: 19000.0,
    category: 'Study Room',
    description:
      'Ergonomic solid-surface studio desk with integrated pencil tray and optional under-mount drawer pedestal.',
    svgType: 'study-desk',
    default_delivery_fee: 1000.0,
    badge: 'Workspace Spec',
    isNew: true,
  },
  {
    product_id: 6,
    name: 'Modular Wooden-Base Sofa',
    base_price: 61250.0,
    category: 'Living Room',
    description:
      'Deep upholstered cushions resting on an exposed solid timber plinth with custom leg and chaise configurations.',
    svgType: 'modular-sofa',
    default_delivery_fee: 1000.0,
    badge: 'Plinth & Fabric',
    isNew: false,
  },
];

const PUBLIC_OPTIONS: CustomizationOption[] = [
  { option_id: 101, product_id: 1, option_group: 'MATERIAL', option_value: 'European White Oak', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 102, product_id: 1, option_group: 'MATERIAL', option_value: 'American Black Walnut', extra_cost: 280, swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', woodPalette: WALNUT_PALETTE },
  { option_id: 103, product_id: 1, option_group: 'COLOR', option_value: 'Natural Honey Stain', extra_cost: 0, swatchBg: '#C49A6C' },
  { option_id: 104, product_id: 1, option_group: 'COLOR', option_value: 'Smoked Espresso Tint', extra_cost: 95, swatchBg: '#4D321F', woodPalette: WALNUT_PALETTE },
  { option_id: 105, product_id: 1, option_group: 'FINISH', option_value: 'Raw Matte Wax', extra_cost: 0 },
  { option_id: 106, product_id: 1, option_group: 'FINISH', option_value: 'Waterproof Natural Oil Seal', extra_cost: 110, svgFeature: 'natural-oil' },
  { option_id: 107, product_id: 1, option_group: 'OTHER', option_value: 'Butterfly Extension Leaf (+40 cm)', extra_cost: 320, svgFeature: 'extension' },
  { option_id: 108, product_id: 1, option_group: 'OTHER', option_value: 'Matte Black Steel Legs', extra_cost: 185, svgFeature: 'metal-legs' },
  { option_id: 201, product_id: 2, option_group: 'MATERIAL', option_value: 'Baltic Birch & Oak Veneer', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)', woodPalette: BIRCH_PALETTE },
  { option_id: 202, product_id: 2, option_group: 'MATERIAL', option_value: 'Solid European Oak', extra_cost: 210, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 203, product_id: 2, option_group: 'COLOR', option_value: 'Warm Sand Tone', extra_cost: 0, swatchBg: '#E3CFAF' },
  { option_id: 204, product_id: 2, option_group: 'COLOR', option_value: 'Anthracite Matte Lacquer', extra_cost: 130, swatchBg: '#4B5057', woodPalette: ANTHRACITE_PALETTE },
  { option_id: 205, product_id: 2, option_group: 'FINISH', option_value: 'Satin Beeswax', extra_cost: 0 },
  { option_id: 206, product_id: 2, option_group: 'FINISH', option_value: 'UV Satin Varnish', extra_cost: 75, svgFeature: 'natural-oil' },
  { option_id: 207, product_id: 2, option_group: 'OTHER', option_value: 'Extra Solid Timber Shelf (+1 Tier)', extra_cost: 95, svgFeature: 'extra-shelf' },
  { option_id: 208, product_id: 2, option_group: 'OTHER', option_value: 'Lower Double-Door Cabinet Module', extra_cost: 240, svgFeature: 'bottom-cabinet' },
  { option_id: 301, product_id: 3, option_group: 'MATERIAL', option_value: 'European White Oak', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 302, product_id: 3, option_group: 'MATERIAL', option_value: 'American Black Walnut', extra_cost: 420, swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', woodPalette: WALNUT_PALETTE },
  { option_id: 303, product_id: 3, option_group: 'COLOR', option_value: 'Clear Natural Grain', extra_cost: 0, swatchBg: '#C49A6C' },
  { option_id: 304, product_id: 3, option_group: 'COLOR', option_value: 'Charcoal Ebonized Ash', extra_cost: 190, swatchBg: '#2E2F31', woodPalette: CHARCOAL_PALETTE },
  { option_id: 305, product_id: 3, option_group: 'FINISH', option_value: 'Hand-Rubbed Matte Oil', extra_cost: 0 },
  { option_id: 306, product_id: 3, option_group: 'FINISH', option_value: 'High-Durability Silk Lacquer', extra_cost: 150, svgFeature: 'natural-oil' },
  { option_id: 307, product_id: 3, option_group: 'OTHER', option_value: 'Center Full-Height Beveled Mirror', extra_cost: 260, svgFeature: 'mirror-door' },
  { option_id: 308, product_id: 3, option_group: 'OTHER', option_value: 'Soft-Close Hinge & 3-Drawer Bay', extra_cost: 310, svgFeature: 'extra-drawer' },
  { option_id: 401, product_id: 4, option_group: 'MATERIAL', option_value: 'European White Oak', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 402, product_id: 4, option_group: 'MATERIAL', option_value: 'American Black Walnut', extra_cost: 220, swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', woodPalette: WALNUT_PALETTE },
  { option_id: 403, product_id: 4, option_group: 'COLOR', option_value: 'Golden Natural Tone', extra_cost: 0, swatchBg: '#C49A6C' },
  { option_id: 404, product_id: 4, option_group: 'COLOR', option_value: 'Nordic Pale Birch Wash', extra_cost: 65, swatchBg: '#E3CFAF', woodPalette: BIRCH_PALETTE },
  { option_id: 405, product_id: 4, option_group: 'FINISH', option_value: 'Matte Hardwax Oil', extra_cost: 0 },
  { option_id: 406, product_id: 4, option_group: 'FINISH', option_value: 'Semi-Gloss Danish Oil', extra_cost: 80, svgFeature: 'natural-oil' },
  { option_id: 407, product_id: 4, option_group: 'OTHER', option_value: 'Concealed Cable Routing & Grommet', extra_cost: 65, svgFeature: 'cable-channel' },
  { option_id: 408, product_id: 4, option_group: 'OTHER', option_value: 'Matte Black Steel Hairpin Frame', extra_cost: 140, svgFeature: 'metal-legs' },
  { option_id: 501, product_id: 5, option_group: 'MATERIAL', option_value: 'European White Oak', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 502, product_id: 5, option_group: 'MATERIAL', option_value: 'Light Scandinavian Birch', extra_cost: 85, swatchBg: 'linear-gradient(135deg, #F0E2CA 0%, #E3CFAF 55%, #C4AD89 100%)', woodPalette: BIRCH_PALETTE },
  { option_id: 503, product_id: 5, option_group: 'COLOR', option_value: 'Natural Clear Oil', extra_cost: 0, swatchBg: '#C49A6C' },
  { option_id: 504, product_id: 5, option_group: 'COLOR', option_value: 'Matte Black Ash Stain', extra_cost: 110, swatchBg: '#2E2F31', woodPalette: CHARCOAL_PALETTE },
  { option_id: 505, product_id: 5, option_group: 'FINISH', option_value: 'Velvet Matte Seal', extra_cost: 0 },
  { option_id: 506, product_id: 5, option_group: 'FINISH', option_value: 'Scratch-Resistant Polyurethane', extra_cost: 90, svgFeature: 'natural-oil' },
  { option_id: 507, product_id: 5, option_group: 'OTHER', option_value: '2-Drawer Suspended Pedestal', extra_cost: 215, svgFeature: 'extra-drawer' },
  { option_id: 508, product_id: 5, option_group: 'OTHER', option_value: 'Integrated Power & Cable Tray', extra_cost: 95, svgFeature: 'cable-channel' },
  { option_id: 601, product_id: 6, option_group: 'MATERIAL', option_value: 'European White Oak Plinth', extra_cost: 0, swatchBg: 'linear-gradient(135deg, #D9B58C 0%, #C49A6C 55%, #9C7449 100%)', woodPalette: OAK_PALETTE },
  { option_id: 602, product_id: 6, option_group: 'MATERIAL', option_value: 'American Black Walnut Plinth', extra_cost: 340, swatchBg: 'linear-gradient(135deg, #8A6042 0%, #6E4A30 55%, #4D321F 100%)', woodPalette: WALNUT_PALETTE },
  { option_id: 603, product_id: 6, option_group: 'COLOR', option_value: 'Warm Oatmeal Boucle', extra_cost: 0, swatchBg: '#F4F1EA' },
  { option_id: 604, product_id: 6, option_group: 'COLOR', option_value: 'Organic Sand Belgian Linen', extra_cost: 240, swatchBg: '#E6DEC8', svgFeature: 'linen-fabric' },
  { option_id: 605, product_id: 6, option_group: 'FINISH', option_value: 'Natural Beeswax Base Polish', extra_cost: 0 },
  { option_id: 606, product_id: 6, option_group: 'FINISH', option_value: 'Moisture-Shield Timber Oil', extra_cost: 120, svgFeature: 'natural-oil' },
  { option_id: 607, product_id: 6, option_group: 'OTHER', option_value: 'Chaise Lounge Ottoman Module', extra_cost: 480, svgFeature: 'ottoman-module' },
  { option_id: 608, product_id: 6, option_group: 'OTHER', option_value: 'Matte Black Architectural Legs', extra_cost: 165, svgFeature: 'metal-legs' },
];

export function createInitialPublicState(): GeppettoDatabase {
  const isSsr = typeof window === 'undefined';
  return {
    customers: [],
    staffUsers: [],
    products: isSsr ? PUBLIC_PRODUCTS : [],
    customizationOptions: isSsr ? PUBLIC_OPTIONS : [],
    quotations: [],
    quotationOptions: [],
    orders: [],
    orderStatusHistory: [],
    payments: [],
    qualityInspections: [],
    materials: [],
    productMaterials: [],
  };
}
