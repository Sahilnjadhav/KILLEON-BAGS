/**
 * KILLEON BAGS — Offline Store Locations
 *
 * DEMO DATA — These are illustrative store records created for the store-locator UI.
 * They are NOT verified physical KILLEON store addresses.
 * Replace this array with real store records when actual locations are confirmed.
 *
 * Each record supports:
 *  id          — unique identifier
 *  name        — display store name
 *  city        — city name (used for search / filtering)
 *  state       — Indian state name (used for filtering)
 *  address     — full street address
 *  phone       — contact phone number
 *  email       — contact email address
 *  imageUrl    — representative store / locality image
 *  mapQuery    — URL-encoded address string appended to Google Maps search URL
 *  isDemo      — true → show "Demo Location" disclaimer on card
 */

export const STORE_LOCATIONS = [
  {
    id: 'store-mum-01',
    name: 'KILLEON Flagship — Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'Shop 4, Elco Arcade, Hill Road, Bandra West, Mumbai – 400050',
    phone: '+91 98200 00001',
    email: 'bandra@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Elco+Arcade+Hill+Road+Bandra+West+Mumbai+400050',
    isDemo: true,
  },
  {
    id: 'store-mum-02',
    name: 'KILLEON — Lower Parel',
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'Unit 12, Phoenix Palladium, Senapati Bapat Marg, Lower Parel, Mumbai – 400013',
    phone: '+91 98200 00002',
    email: 'lowerparel@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Phoenix+Palladium+Lower+Parel+Mumbai+400013',
    isDemo: true,
  },
  {
    id: 'store-del-01',
    name: 'KILLEON — Connaught Place',
    city: 'New Delhi',
    state: 'Delhi',
    address: 'G-14, Connaught Place, New Delhi – 110001',
    phone: '+91 98100 00003',
    email: 'cp@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1567360425618-1594206637d2?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'G-14+Connaught+Place+New+Delhi+110001',
    isDemo: true,
  },
  {
    id: 'store-del-02',
    name: 'KILLEON — Select Citywalk',
    city: 'New Delhi',
    state: 'Delhi',
    address: 'Shop 108, Select Citywalk Mall, Saket, New Delhi – 110017',
    phone: '+91 98100 00004',
    email: 'saket@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1550966871-3ed3cfd6b9ca?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Select+Citywalk+Mall+Saket+New+Delhi+110017',
    isDemo: true,
  },
  {
    id: 'store-blr-01',
    name: 'KILLEON — Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    address: '100 Feet Road, Indiranagar, Bengaluru – 560038',
    phone: '+91 98440 00005',
    email: 'indiranagar@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
    mapQuery: '100+Feet+Road+Indiranagar+Bengaluru+560038',
    isDemo: true,
  },
  {
    id: 'store-blr-02',
    name: 'KILLEON — UB City',
    city: 'Bengaluru',
    state: 'Karnataka',
    address: 'UB City Mall, Vittal Mallya Road, Bengaluru – 560001',
    phone: '+91 98440 00006',
    email: 'ubcity@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1567958451986-2de427a4a0be?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'UB+City+Mall+Vittal+Mallya+Road+Bengaluru+560001',
    isDemo: true,
  },
  {
    id: 'store-pun-01',
    name: 'KILLEON — FC Road',
    city: 'Pune',
    state: 'Maharashtra',
    address: '22, Fergusson College Road, Shivajinagar, Pune – 411004',
    phone: '+91 98220 00007',
    email: 'fcroad@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80',
    mapQuery: '22+Fergusson+College+Road+Shivajinagar+Pune+411004',
    isDemo: true,
  },
  {
    id: 'store-hyd-01',
    name: 'KILLEON — Banjara Hills',
    city: 'Hyderabad',
    state: 'Telangana',
    address: 'Road No. 12, Banjara Hills, Hyderabad – 500034',
    phone: '+91 98490 00008',
    email: 'banjarahills@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1509909756405-be0199881695?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Road+No.+12+Banjara+Hills+Hyderabad+500034',
    isDemo: true,
  },
  {
    id: 'store-che-01',
    name: 'KILLEON — T. Nagar',
    city: 'Chennai',
    state: 'Tamil Nadu',
    address: '18, Usman Road, T. Nagar, Chennai – 600017',
    phone: '+91 98410 00009',
    email: 'tnagar@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1535025183041-0991a977e25b?auto=format&fit=crop&w=800&q=80',
    mapQuery: '18+Usman+Road+T.+Nagar+Chennai+600017',
    isDemo: true,
  },
  {
    id: 'store-kol-01',
    name: 'KILLEON — Park Street',
    city: 'Kolkata',
    state: 'West Bengal',
    address: '11, Park Street, Kolkata – 700016',
    phone: '+91 98300 00010',
    email: 'parkstreet@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=800&q=80',
    mapQuery: '11+Park+Street+Kolkata+700016',
    isDemo: true,
  },
  {
    id: 'store-nash-01',
    name: 'KILLEON — College Road',
    city: 'Nashik',
    state: 'Maharashtra',
    address: 'Yeolekar Mala, College Road, Nashik – 422012',
    phone: '+91 98230 00011',
    email: 'nashik@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1543857182-cb03b61bf5ce?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Yeolekar+Mala+College+Road+Nashik+422012',
    isDemo: true,
  },
  {
    id: 'store-ahm-01',
    name: 'KILLEON — CG Road',
    city: 'Ahmedabad',
    state: 'Gujarat',
    address: 'Shop 7, Navrangpura, CG Road, Ahmedabad – 380009',
    phone: '+91 98250 00012',
    email: 'cgroad@killeon.in',
    imageUrl: 'https://images.unsplash.com/photo-1527359443443-84a48aec73d2?auto=format&fit=crop&w=800&q=80',
    mapQuery: 'Navrangpura+CG+Road+Ahmedabad+380009',
    isDemo: true,
  },
];

/** Derive unique states for filter dropdown */
export const STORE_STATES = [...new Set(STORE_LOCATIONS.map((s) => s.state))].sort();

/** Derive unique cities for filter dropdown */
export const STORE_CITIES = [...new Set(STORE_LOCATIONS.map((s) => s.city))].sort();
