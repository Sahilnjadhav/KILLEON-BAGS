// =============================================================================
// KILLEON BAGS ADMIN — NAVIGATION CONFIG
// =============================================================================
import {
  LayoutDashboard,
  Tag,
  Layers,
  Package,
  Warehouse,
  ShoppingCart,
  Users,
  TicketPercent,
  QrCode,
  MapPin,
  Home,
  Info,
  Phone,
  Lock,
  FileText,
  Truck,
  RotateCcw,
  HelpCircle,
  PanelBottom,
  Settings,
} from 'lucide-react';

export const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { label: 'Categories',    path: '/categories',    icon: Tag      },
      { label: 'Subcategories', path: '/subcategories', icon: Layers   },
      { label: 'Products',      path: '/products',      icon: Package  },
      { label: 'Inventory',     path: '/inventory',     icon: Warehouse },
    ],
  },
  {
    label: 'Sales',
    items: [
      { label: 'Orders',    path: '/orders',    icon: ShoppingCart },
      { label: 'Customers', path: '/customers', icon: Users        },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { label: 'Offers & Coupons', path: '/offers',    icon: TicketPercent },
      { label: 'QR Offer Cards',   path: '/qr-cards',  icon: QrCode        },
    ],
  },
  {
    label: 'Business Locations',
    items: [
      { label: 'Offline Stores', path: '/stores', icon: MapPin },
    ],
  },
  {
    label: 'Website Content',
    items: [
      { label: 'Homepage Content',   path: '/content/homepage',        icon: Home     },
      { label: 'About Us',           path: '/content/about',           icon: Info     },
      { label: 'Contact Us',         path: '/content/contact',         icon: Phone    },
      { label: 'Privacy Policy',     path: '/content/privacy-policy',  icon: Lock     },
      { label: 'Terms & Conditions', path: '/content/terms',           icon: FileText },
      { label: 'Shipping & Delivery',path: '/content/shipping',        icon: Truck    },
      { label: 'Return & Exchange',  path: '/content/returns',         icon: RotateCcw},
      { label: 'FAQs',               path: '/content/faqs',            icon: HelpCircle},
      { label: 'Footer Management',  path: '/content/footer',          icon: PanelBottom},
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'General Settings', path: '/settings', icon: Settings },
    ],
  },
];
