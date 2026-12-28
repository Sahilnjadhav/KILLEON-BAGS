/**
 * CMS Default content for the customer website.
 * These are fallbacks used when no CMS content has been published to MongoDB yet.
 * When an admin publishes content, the pages fetch from the backend and
 * these defaults are no longer used.
 */

export const INITIAL_ABOUT_CONTENT = {
  subtitle: 'The Atelier Story',
  title: 'Precision Carry Goods: The Story of KILLEON',
  description:
    'Engineered for corporate executives, digital nomads, and discerning travelers who demand both structural integrity and understated luxury.',
  heroImage:
    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1200&q=80',
  heroCaption: 'Handcrafted Precision • Engineered in India • Built for Modern Journeys',
  storyParagraphs: [
    'Founded with the conviction that carry-goods should bridge aesthetic elegance and utilitarian performance, KILLEON BAGS focuses on five core silhouettes: executive office bags, shockproof laptop folios, structured business briefcases, ergonomic backpacks, and expandable travel duffels.',
    'In an era dominated by disposable, synthetic accessories, we craft carry-solutions designed to endure daily boardroom meetings, inter-city flights, and arduous campus commutes.',
  ],
  signatureSilhouettesTitle: 'Our Craftsmanship Benchmarks',
  craftsmanshipHighlights: [
    {
      id: 'ch-1',
      title: 'Full-Grain Vegan Leather',
      description: 'Cruelty-free, weather-resistant polymer leather that patinas with dignity.',
    },
    {
      id: 'ch-2',
      title: 'EVA Shock Armor',
      description: 'High-density cell foam suspended cradles protecting 14" to 16" laptops.',
    },
    {
      id: 'ch-3',
      title: 'Japanese YKK Hardware',
      description: 'Smooth, corrosion-resistant zippers tested for 10,000 cycles.',
    },
    {
      id: 'ch-4',
      title: 'Anatomical Ergonomics',
      description: 'Dual-density shoulder straps and breathable 3D air-mesh lumbar pads.',
    },
  ],
};

export const INITIAL_CONTACT_CONTENT = {
  subtitle: 'Direct Concierge & Atelier Assistance',
  title: 'Contact KILLEON BAGS',
  description:
    'Have questions regarding executive briefcases, laptop compartment dimensions, ergonomic backpacks, or corporate gift orders? We are here to assist.',
  conciergeEyebrow: 'Atelier Concierge Desk',
  conciergeTitle: 'Customer Care & Product Support',
  conciergeDescription:
    'Reach out to our specialists for sizing guidance, dispatch tracking, or bulk institutional orders.',
  helplinePhone: '+91 80000 12345',
  officialEmail: 'care@killeonbags.com',
  businessAddress: 'Bengaluru, Karnataka – Registered Office & Atelier Facility',
  operatingHours: 'Monday – Saturday: 10:00 AM – 7:30 PM IST (Excluding Public Holidays)',
  corporateNotice:
    'Looking to customize briefcases or laptop folios with corporate embossing for teams of 20+? Select "Corporate Inquiry" in the contact form.',
  socialLinks: {
    instagram: 'https://instagram.com/killeonbags',
    facebook: 'https://facebook.com/killeonbags',
    twitter: 'https://twitter.com/killeonbags',
    linkedin: 'https://linkedin.com/company/killeonbags',
  },
};

export const INITIAL_PRIVACY_CONTENT = {
  subtitle: 'Data Protection & Privacy Standards',
  title: 'Privacy Policy',
  description: 'How KILLEON BAGS collects, handles, stores, and safeguards customer information.',
  draftDisclaimer:
    'This privacy policy is a template draft. Prior to commercial deployment, it must undergo comprehensive review by certified legal counsel.',
  sections: [
    {
      id: 'sec-1',
      heading: '1. Information We Collect',
      content:
        'When you browse our catalog or place an order, we collect personal information including your name, shipping address, email address, and phone number.',
    },
    {
      id: 'sec-2',
      heading: '2. Purpose of Data Processing',
      content:
        'We use your data solely to fulfill orders, arrange courier dispatch, provide order updates, and process returns or warranty requests.',
    },
    {
      id: 'sec-3',
      heading: '3. Data Security & Storage',
      content:
        'All communication is encrypted via 256-bit TLS. Data at rest is encrypted in access-controlled environments.',
    },
    {
      id: 'sec-4',
      heading: '4. Third-Party Sharing',
      content:
        'KILLEON does not sell your personal data. Data is shared exclusively with logistics carriers for delivery and transactional messaging gateways.',
    },
    {
      id: 'sec-5',
      heading: '5. Grievance Redressal',
      content:
        'You have the right to request access, correction, or deletion of your personal data. Contact our Grievance Officer at privacy@killeonbags.com.',
    },
  ],
};

export const INITIAL_TERMS_CONTENT = {
  subtitle: 'Legal Agreement & Operational Framework',
  title: 'Terms & Conditions',
  description: 'The terms governing your browsing, interaction, and purchase on the KILLEON platform.',
  draftDisclaimer:
    'These terms represent framework draft content. Commercial terms must undergo formal legal scrutiny prior to commercial store launch.',
  sections: [
    {
      id: 'term-1',
      heading: '1. Acceptance of Terms',
      content:
        'By accessing or using the KILLEON platform, you agree to be bound by these Terms and Conditions and our Privacy Policy.',
    },
    {
      id: 'term-2',
      heading: '2. Product Specifications',
      content:
        'We endeavor to accurately display bag colors, textures, and dimensions. Natural material variations are intrinsic to handcrafted goods.',
    },
    {
      id: 'term-3',
      heading: '3. Pricing & Order Confirmation',
      content:
        'All prices are listed in Indian Rupees (INR) inclusive of GST. An order confirmation email constitutes receipt, not legal acceptance until dispatched.',
    },
  ],
};

export const INITIAL_SHIPPING_CONTENT = {
  subtitle: 'Pan-India Logistics & Dispatch',
  title: 'Shipping & Delivery Policy',
  description:
    'Guidelines regarding order dispatch, delivery timelines, and transit insurance for our handcrafted bags.',
  freeShippingThreshold: 1999,
  flatShippingFee: 199,
  codAvailable: true,
  codFee: 50,
  codMaxLimit: 10000,
  dispatchTime: '24 to 48 business hours',
  estimatedDeliveryMetro: '2 to 4 business days',
  estimatedDeliveryRegional: '4 to 6 business days',
  carrierPartners: 'Blue Dart Express, Delhivery, DTDC, Xpressbees',
  packagingInstructions:
    'All consignments are packed in tamper-evident bubble polybags with an outer reinforced corrugated box.',
  insuranceText: '100% Comprehensive Transit Insurance included at no additional cost.',
  regions: [
    { id: 'reg-1', name: 'Tier 1 Metro Hubs', estimate: '2 to 4 business days', active: true },
    { id: 'reg-2', name: 'Tier 2 State Capitals', estimate: '3 to 5 business days', active: true },
    { id: 'reg-3', name: 'Tier 3 & Regional Districts', estimate: '5 to 7 business days', active: true },
    { id: 'reg-4', name: 'Special Transit Zones', estimate: '7 to 10 business days', active: true },
  ],
};

export const INITIAL_RETURN_CONTENT = {
  subtitle: 'Customer Assurance & Satisfaction',
  title: 'Return & Refund Policy',
  description: 'Straightforward 7-day return and doorstep exchange policy for all our bags.',
  returnWindowDays: 7,
  exchangeWindowDays: 7,
  doorstepPickupAvailable: true,
  refundProcessingDays: '5 to 7 business days',
  refundMode: 'Original Payment Source (Bank/UPI/Card) or Instant Store Credit',
  acceptedConditions: [
    'Bag is completely unused, uncarried, and free of dirt or scuffs.',
    'All original brand tags and dust bags are attached and returned.',
    'Defect reported within the 7-day return window with photographs.',
    'Incorrect silhouette or color received compared to the confirmed order.',
  ],
  rejectedConditions: [
    'Bags showing signs of everyday use, corner wear, or stains.',
    'Items returned without original tags or invoice copy.',
    'Custom corporate debossed or personalized monogrammed bags.',
    'Requests initiated beyond the 7-day post-delivery cutoff.',
  ],
  customerInstructions:
    'To initiate a return or exchange, visit My Orders in your account, select the item and click "Request Return".',
};

export const INITIAL_FAQS = [
  {
    id: 'faq-1',
    category: 'Executive Briefcases & Laptop Bags',
    question: 'What laptop screen sizes do your briefcases accommodate?',
    answer:
      'Our standard models accommodate up to 14" ultrabooks. The Sovereign and CyberShield series protect 15.6" and 16" creator laptops.',
    order: 1,
    status: 'active',
  },
  {
    id: 'faq-2',
    category: 'Executive Briefcases & Laptop Bags',
    question: 'Are KILLEON bags water-resistant?',
    answer:
      'Yes. All exterior shells are treated with an eco-friendly hydrophobic coating. Key compartments feature water-resistant zippers.',
    order: 2,
    status: 'active',
  },
  {
    id: 'faq-3',
    category: 'Shipping, Delivery & Tracking',
    question: 'How long does delivery take?',
    answer:
      'Metro cities: 2 to 4 business days. Tier 2 and regional destinations: 4 to 6 business days.',
    order: 3,
    status: 'active',
  },
  {
    id: 'faq-4',
    category: 'Returns, Exchanges & Warranty Draft',
    question: 'What is your return window?',
    answer:
      'We support a 7-day doorstep return and exchange window from the date of confirmed delivery. Bags must be unused and in original packaging.',
    order: 4,
    status: 'active',
  },
];

export const INITIAL_FOOTER_CONTENT = {
  logoText: 'KILLEON BAGS',
  tagline: 'Precision Engineered Bags for Modern Executives & Nomads',
  copyrightText: `© ${new Date().getFullYear()} KILLEON BAGS. All rights reserved.`,
};

// Re-export alias used by HomePage
export const INITIAL_HOMEPAGE_CONTENT = {
  hero: {
    badgeText: 'EXECUTIVE & TECH CARRY GEAR 2026',
    heading: 'Engineered for Modern Executives & Nomads.',
    description: 'Discover precision-stitched briefcases, shockproof laptop backpacks, and weatherproof travel duffels calibrated for seamless boardroom-to-airport mobility.',
    primaryCtaText: 'Shop Now',
    primaryCtaLink: '/shop',
    secondaryCtaText: 'Business Briefcases',
    secondaryCtaLink: '/categories/business-briefcases',
    heroImage: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=85',
    flagshipTag: 'Flagship Briefcase',
    flagshipTitle: 'Sovereign Executive Briefcase',
    flagshipLink: '/product/sovereign-executive-leather-briefcase',
    trustStats: [
      { id: 'ts-1', value: '40+', label: 'Executive Designs' },
      { id: 'ts-2', value: '100%', label: 'Weather-Sealed' },
      { id: 'ts-3', value: '1-Year', label: 'Bag Warranty' },
    ],
  },
};
