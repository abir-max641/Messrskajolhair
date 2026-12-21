// Editable website text. These are fallbacks that are shown until the admin saves
// their own wording. They contain no statistics, certifications or invented facts.
// The phone / WhatsApp details were supplied by the business owner.

export const CONTENT_FIELDS = [
  { key: 'heroTitle', label: 'Homepage headline', type: 'text', max: 120, group: 'Homepage' },
  { key: 'heroText', label: 'Homepage description', type: 'textarea', max: 400, group: 'Homepage' },
  { key: 'introTitle', label: 'Company introduction – title', type: 'text', max: 140, group: 'Homepage' },
  { key: 'introText', label: 'Company introduction – text', type: 'textarea', max: 900, group: 'Homepage' },
  { key: 'wholesaleText', label: 'Wholesale & custom orders – text', type: 'textarea', max: 900, group: 'Homepage' },
  { key: 'aboutIntro', label: 'About – company introduction', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'aboutActivities', label: 'About – manufacturing activities', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'aboutQuality', label: 'About – product quality approach', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'aboutValues', label: 'About – business values (one per line)', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'aboutCommitment', label: 'About – commitment to customers', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'aboutInquiries', label: 'About – domestic & international inquiries', type: 'textarea', max: 1200, group: 'About Us' },
  { key: 'phone', label: 'Phone number (shown on site)', type: 'text', max: 40, group: 'Contact' },
  { key: 'whatsapp', label: 'WhatsApp number (digits with country code, e.g. 8801XXXXXXXXX)', type: 'text', max: 20, group: 'Contact' },
  { key: 'whatsappUsername', label: 'WhatsApp username (optional)', type: 'text', max: 60, group: 'Contact' },
  { key: 'email', label: 'Email address (leave empty to hide)', type: 'text', max: 160, group: 'Contact' },
  { key: 'address', label: 'Factory address (leave empty to hide)', type: 'textarea', max: 400, group: 'Contact' },
  { key: 'mapUrl', label: 'Google Maps embed URL (Share → Embed a map → copy the src URL; leave empty to hide)', type: 'url', max: 800, group: 'Contact' },
];

export const DEFAULT_CONTENT = {
  heroTitle: 'Quality Hair Caps, Crafted with Care',
  heroText:
    'Discover quality hair cap manufacturing solutions with reliable production, careful finishing, and customized options for your business.',
  introTitle: 'A hair cap manufacturer for domestic and international buyers',
  introText:
    'Messrs Kajol Hair is a hair cap manufacturing company. We make hair caps, supply wholesale buyers and produce customized orders to match your requirements. Browse the catalog, then send an inquiry or message us on WhatsApp.',
  wholesaleText:
    'Buying for a salon, shop or brand? We welcome bulk and wholesale inquiries, and we can discuss custom sizes, colors, designs and special manufacturing requirements. Tell us what you need and we will reply with the details.',
  aboutIntro:
    'Messrs Kajol Hair is a hair cap manufacturing company serving domestic and international buyers. We focus on careful workmanship and clear communication, so buyers know what they are ordering and what to expect.',
  aboutActivities:
    'Our work is manufacturing hair caps: preparing materials, making the cap bases by hand, finishing, inspecting and packing orders. We also take wholesale orders and customized orders.',
  aboutQuality:
    'We aim for consistent quality by checking materials, workmanship, finishing and size before an order is packed.',
  aboutValues:
    'Honesty – we describe our products and options as they are.\nReliability – we aim to deliver what was agreed.\nCare – attention to detail in making and finishing each cap.\nClear communication – simple, direct answers to your questions.',
  aboutCommitment:
    'We want every buyer, large or small, to receive clear answers and products that match what was agreed.',
  aboutInquiries:
    'We welcome inquiries from buyers in Bangladesh and abroad. Send an inquiry or message us on WhatsApp with the product, the quantity and any customization you need.',
  phone: '+8801713581569',
  whatsapp: '8801713581569',
  whatsappUsername: '@anwar.hossan.75054689',
  email: '',
  address: '',
  mapUrl: '',
};

export const GALLERY_CATEGORIES = ['Factory', 'Production', 'Machinery', 'Products', 'Quality Inspection'];
export const PRODUCT_STATUSES = ['available', 'made_to_order', 'unavailable'];
export const INQUIRY_STATUSES = ['pending', 'contacted', 'completed'];
