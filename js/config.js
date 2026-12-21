/**
 * Meal Mitra — Central Frontend Configuration
 *
 * No secrets, Gemini API keys, or Firebase service credentials are stored here.
 * Any AI, QR generation, authentication, or Firestore access must go through
 * the Python/FastAPI backend configured by `apiBaseUrl`.
 */
export const CONFIG = {
  appName: 'Meal Mitra',
  topic: 'Food Reduction and Expiry System Management',
  projectType: 'Community Project',
  version: '1.0.0',

  // Auto-use same origin when served by FastAPI; fallback to :8000 for static dev servers.
  defaultApiBaseUrl:
    typeof window !== 'undefined' &&
    window.location &&
    window.location.protocol.startsWith('http') &&
    !['5173', '5500', '3000'].includes(window.location.port)
      ? window.location.origin
      : 'http://localhost:8000',
  apiTimeoutMs: 6000,
  storageKey: 'meal_mitra_demo_state_v1',
  prefsKey: 'meal_mitra_prefs_v1',
  authKey: 'meal_mitra_auth_v1',

  team: [
    { name: 'Suhas S. Holla', initials: 'SH', role: 'Project Member' },
    { name: 'Uday Gouda Patil', initials: 'UP', role: 'Project Member' },
    { name: 'Shantesh', initials: 'S', role: 'Project Member' },
    { name: 'Sujay S. Shetty', initials: 'SS', role: 'Project Member' },
  ],

  roles: [
    {
      id: 'kitchen',
      labelKey: 'roles.kitchen',
      short: 'RT',
      portalTitle: 'Restaurant / Kitchen Login',
      orgLabel: 'Restaurant or Kitchen Name',
      orgPlaceholder: 'e.g. Koramangala Spice Kitchen',
      demoEmail: 'kitchen@mealmitra.local',
      demoPass: 'kitchen123',
      allowRegister: true,
      landingHash: '#/overview',
      descriptionKey: 'roles.kitchenDesc',
      recommendedSections: ['overview', 'prep-menu', 'waste-inventory', 'food-safety', 'rescue-hub'],
    },
    {
      id: 'ngo',
      labelKey: 'roles.ngo',
      short: 'NG',
      portalTitle: 'NGO / Community Partner Login',
      orgLabel: 'NGO / Organisation Name',
      orgPlaceholder: 'e.g. Annapoorna Food Bank',
      demoEmail: 'ngo@mealmitra.local',
      demoPass: 'ngo123',
      allowRegister: true,
      landingHash: '#/rescue-hub',
      descriptionKey: 'roles.ngoDesc',
      recommendedSections: ['overview', 'rescue-hub', 'food-safety', 'impact-reports', 'partners-admin'],
    },
    {
      id: 'event_coordinator',
      labelKey: 'roles.event_coordinator',
      short: 'EC',
      portalTitle: 'Event Coordinator Login',
      orgLabel: 'Event / Venue / Committee Name',
      orgPlaceholder: 'e.g. Bengaluru Campus Fest Committee',
      demoEmail: 'events@mealmitra.local',
      demoPass: 'events123',
      allowRegister: true,
      landingHash: '#/feature/17',
      descriptionKey: 'roles.event_coordinatorDesc',
      recommendedSections: ['overview', 'prep-menu', 'rescue-hub', 'food-safety'],
    },
    {
      id: 'volunteer',
      labelKey: 'roles.volunteer',
      short: 'VD',
      portalTitle: 'Volunteer / Driver Login',
      orgLabel: 'Area & Vehicle / Group',
      orgPlaceholder: 'e.g. Indiranagar Two-Wheeler Fleet',
      demoEmail: 'volunteer@mealmitra.local',
      demoPass: 'volunteer123',
      allowRegister: true,
      landingHash: '#/rescue-hub',
      descriptionKey: 'roles.volunteerDesc',
      recommendedSections: ['overview', 'rescue-hub', 'food-safety'],
    },
    {
      id: 'admin',
      labelKey: 'roles.admin',
      short: 'AD',
      portalTitle: 'Administrator Login',
      orgLabel: 'Governance Team',
      orgPlaceholder: 'Meal Mitra Governance',
      demoEmail: 'admin@mealmitra.local',
      demoPass: 'admin123',
      allowRegister: false,
      landingHash: '#/feature/23',
      descriptionKey: 'roles.adminDesc',
      recommendedSections: ['overview', 'features', 'partners-admin', 'impact-reports', 'food-safety', 'settings'],
    },
  ],

  rescueStages: [
    'Draft',
    'Posted',
    'Needs Human Review',
    'Match Proposed',
    'Approved',
    'Pickup Arranged',
    'Collected',
    'Recipient Confirmed',
    'Cancelled',
  ],

  // Stages that require explicit human confirmation before transition
  consequentialStages: [
    'Approved',
    'Pickup Arranged',
    'Collected',
    'Recipient Confirmed',
    'Cancelled',
  ],

  foodCategories: [
    'Cooked Rice & Grains',
    'Curry & Dal',
    'Vegetables & Produce',
    'Bakery & Bread',
    'Dairy & Chilled',
    'Dry Staples',
    'Packed Meals',
    'Beverages & Fruits',
  ],

  wasteReasons: [
    'Over-preparation',
    'Attendance drop',
    'Plate leftover',
    'Expired in storage',
    'Spoilage / damage',
    'Trim / peel prep loss',
    'Temperature concern',
  ],

  units: ['kg', 'portions', 'litres', 'packets', 'boxes'],

  impactCategories: [
    {
      id: 'predicted',
      label: 'Predicted',
      desc: 'Forecasted surplus or waste before service (model or illustrative estimate).',
      unitDefault: 'kg',
      isEstimate: true,
    },
    {
      id: 'measured',
      label: 'Measured',
      desc: 'Quantities directly weighed or counted by staff on site.',
      unitDefault: 'kg',
      isEstimate: false,
    },
    {
      id: 'donated',
      label: 'Donated',
      desc: 'Surplus batches formally handed over by a donor site.',
      unitDefault: 'kg',
      isEstimate: false,
    },
    {
      id: 'collected',
      label: 'Collected',
      desc: 'Batches recorded as picked up by a volunteer, driver, or partner.',
      unitDefault: 'kg',
      isEstimate: false,
    },
    {
      id: 'recipient_confirmed',
      label: 'Recipient-confirmed',
      desc: 'Batches confirmed received by the community partner/NGO.',
      unitDefault: 'kg',
      isEstimate: false,
    },
    {
      id: 'estimated_env',
      label: 'Estimated environmental impact',
      desc: 'Illustrative CO2e factor estimate — separate from measured food weight.',
      unitDefault: 'kg CO2e (est.)',
      isEstimate: true,
    },
  ],

  pathways: [
    {
      id: 'animal_feed',
      label: 'Authorised animal feed',
      note: 'Requires checking local food-byproduct regulations, hygiene rules, and written recipient authorisation.',
    },
    {
      id: 'composting',
      label: 'Composting',
      note: 'Suitable for organic trim and non-rescuable cooked scraps where aerobic/vermicomposting facilities are authorised.',
    },
    {
      id: 'biogas',
      label: 'Biogas / Anaerobic digestion',
      note: 'Confirm feedstock segregation rules and local biogas plant acceptance before transport.',
    },
    {
      id: 'regulated_disposal',
      label: 'Regulated disposal',
      note: 'Use when items are spoiled, contaminated, or ineligible for rescue/feed/compost per municipal rules.',
    },
  ],
};
