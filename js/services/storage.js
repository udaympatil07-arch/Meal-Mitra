import { CONFIG } from '../config.js';

/**
 * Helper to return YYYY-MM-DD shifted by `days` from today (local time).
 */
export function relDate(days = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function relDateTime(hoursOffset = 0) {
  const d = new Date(Date.now() + hoursOffset * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function uid(prefix = 'rec') {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}-${Date.now().toString(36).slice(-4)}`;
}

/**
 * Clearly labelled sample demo seed data.
 * None of these figures represent real community activity or verified impact.
 */
export function createSeedData() {
  return {
    meta: {
      isDemoSeed: true,
      seededAt: new Date().toISOString(),
      note: 'Sample demo data for Meal Mitra local mode. Not real measurements or achieved impact.',
    },

    sites: [
      {
        id: 'site-kor',
        name: 'Koramangala Community Kitchen',
        area: 'Koramangala, Bengaluru',
        type: 'Community Kitchen',
        dailyMealsAvg: 240,
      },
      {
        id: 'site-ind',
        name: 'Indiranagar Dining Hall',
        area: 'Indiranagar, Bengaluru',
        type: 'Institutional Dining',
        dailyMealsAvg: 180,
      },
      {
        id: 'site-jay',
        name: 'Jayanagar Hostel Mess',
        area: 'Jayanagar, Bengaluru',
        type: 'Student Hostel',
        dailyMealsAvg: 310,
      },
    ],

    inventory: [
      {
        id: 'inv-1',
        siteId: 'site-kor',
        item: 'Paneer (Fresh Block)',
        category: 'Dairy & Chilled',
        quantity: 4.5,
        unit: 'kg',
        expiryDate: relDate(-1),
        storageNotes: 'Chiller rack B · seal opened 2 days ago (sample)',
      },
      {
        id: 'inv-2',
        siteId: 'site-kor',
        item: 'Whole Wheat Bread Loaves',
        category: 'Bakery & Bread',
        quantity: 14,
        unit: 'packets',
        expiryDate: relDate(0),
        storageNotes: 'Dry pantry shelf 2 · keep covered (sample)',
      },
      {
        id: 'inv-3',
        siteId: 'site-ind',
        item: 'Curd / Plain Yogurt',
        category: 'Dairy & Chilled',
        quantity: 8,
        unit: 'litres',
        expiryDate: relDate(1),
        storageNotes: 'Cold room 4°C target (sample — verify thermometer)',
      },
      {
        id: 'inv-4',
        siteId: 'site-jay',
        item: 'Tomatoes (Local Crate)',
        category: 'Vegetables & Produce',
        quantity: 18,
        unit: 'kg',
        expiryDate: relDate(2),
        storageNotes: 'Ventilated crate · sort soft tomatoes first (sample)',
      },
      {
        id: 'inv-5',
        siteId: 'site-jay',
        item: 'Sona Masoori Rice',
        category: 'Dry Staples',
        quantity: 65,
        unit: 'kg',
        expiryDate: relDate(45),
        storageNotes: 'Airtight food-grade drum (sample)',
      },
      {
        id: 'inv-6',
        siteId: 'site-ind',
        item: 'Coriander & Mint Bunches',
        category: 'Vegetables & Produce',
        quantity: 3,
        unit: 'kg',
        expiryDate: relDate(0),
        storageNotes: 'Damp cloth wrap in chiller (sample)',
      },
    ],

    wasteLogs: [
      {
        id: 'wl-1',
        siteId: 'site-kor',
        date: relDate(-1),
        dish: 'Vegetable Pulao',
        category: 'Cooked Rice & Grains',
        quantity: 9.5,
        unit: 'kg',
        reason: 'Over-preparation',
        mealsServed: 215,
        prepared: 245,
        notes: 'Sample log: attendance dipped during evening rain.',
      },
      {
        id: 'wl-2',
        siteId: 'site-kor',
        date: relDate(-2),
        dish: 'Vegetable Pulao',
        category: 'Cooked Rice & Grains',
        quantity: 7.2,
        unit: 'kg',
        reason: 'Over-preparation',
        mealsServed: 228,
        prepared: 250,
        notes: 'Sample log: recurring rice tray leftover.',
      },
      {
        id: 'wl-3',
        siteId: 'site-ind',
        date: relDate(-1),
        dish: 'Sambar & Steamed Rice',
        category: 'Curry & Dal',
        quantity: 5.4,
        unit: 'kg',
        reason: 'Attendance drop',
        mealsServed: 158,
        prepared: 185,
        notes: 'Sample log: Friday early departures.',
      },
      {
        id: 'wl-4',
        siteId: 'site-jay',
        date: relDate(-3),
        dish: 'Chapati & Mixed Veg',
        category: 'Bakery & Bread',
        quantity: 11.0,
        unit: 'kg',
        reason: 'Plate leftover',
        mealsServed: 295,
        prepared: 315,
        notes: 'Sample log: large portion size noted by hostel staff.',
      },
      {
        id: 'wl-5',
        siteId: 'site-jay',
        date: relDate(-4),
        dish: 'Spinach Dal',
        category: 'Curry & Dal',
        quantity: 4.8,
        unit: 'kg',
        reason: 'Trim / peel prep loss',
        mealsServed: 302,
        prepared: 310,
        notes: 'Sample log: leafy green stem trimming.',
      },
      {
        id: 'wl-6',
        siteId: 'site-kor',
        date: relDate(-5),
        dish: 'Curd Rice',
        category: 'Dairy & Chilled',
        quantity: 6.1,
        unit: 'kg',
        reason: 'Over-preparation',
        mealsServed: 220,
        prepared: 245,
        notes: 'Sample log: chilled surplus logged post-lunch.',
      },
      {
        id: 'wl-7',
        siteId: 'site-ind',
        date: relDate(-2),
        dish: 'Tomato Bath',
        category: 'Cooked Rice & Grains',
        quantity: 4.3,
        unit: 'kg',
        reason: 'Expired in storage',
        mealsServed: 165,
        prepared: 175,
        notes: 'Sample log: bruised tomatoes discarded before prep.',
      },
    ],

    menuFlags: [
      {
        dish: 'Vegetable Pulao',
        flagged: true,
        notes: 'Sample note: recurring over-prep on rainy evenings; test smaller final batch.',
      },
      {
        dish: 'Chapati & Mixed Veg',
        flagged: false,
        notes: 'Sample note: review serving spoon size with hostel team.',
      },
    ],

    experiments: [
      {
        id: 'exp-1',
        siteId: 'site-kor',
        title: 'Staggered second batch of Vegetable Pulao (sample)',
        dish: 'Vegetable Pulao',
        baselineStart: relDate(-21),
        baselineEnd: relDate(-15),
        baselineMealsServed: 1520,
        baselineWasteKg: 54.0,
        postStart: relDate(-14),
        postEnd: relDate(-8),
        postMealsServed: 1410,
        postWasteKg: 41.2,
        notes: 'Sample experiment record. Attendance fell ~7% between periods; do not attribute difference solely to the intervention.',
      },
    ],

    purchasePlans: [
      {
        id: 'pur-1',
        siteId: 'site-kor',
        ingredient: 'Sona Masoori Rice',
        unit: 'kg',
        currentStock: 22,
        forecastNeed: 60,
        safetyBuffer: 6,
        proposedPurchase: 44,
        notes: 'Sample plan — review against upcoming event schedule.',
      },
      {
        id: 'pur-2',
        siteId: 'site-ind',
        ingredient: 'Toor Dal',
        unit: 'kg',
        currentStock: 10,
        forecastNeed: 24,
        safetyBuffer: 3,
        proposedPurchase: 17,
        notes: 'Sample plan — editable before approving purchase.',
      },
      {
        id: 'pur-3',
        siteId: 'site-jay',
        ingredient: 'Fresh Tomatoes',
        unit: 'kg',
        currentStock: 18,
        forecastNeed: 32,
        safetyBuffer: 2,
        proposedPurchase: 16,
        notes: 'Sample plan — inspect existing crate expiry first.',
      },
    ],

    events: [
      {
        id: 'evt-1',
        siteId: 'site-kor',
        name: 'Neighbourhood Health Camp Lunch (Sample)',
        date: relDate(2),
        expectedAttendance: 160,
        menuNotes: 'Bisi Bele Bath, Curd Rice, Banana (sample)',
        pickupPlan: 'Notify local NGO partner by 1:30 PM if >10 kg surplus remains.',
        status: 'Planned',
      },
      {
        id: 'evt-2',
        siteId: 'site-jay',
        name: 'Student Cultural Evening Dinner (Sample)',
        date: relDate(5),
        expectedAttendance: 340,
        menuNotes: 'Pulao, Paneer Curry, Gulab Jamun (sample)',
        pickupPlan: 'Pre-stage food-grade trays and assign coordinator review.',
        status: 'Planned',
      },
    ],

    batches: [
      {
        id: 'MM-2026-101',
        siteId: 'site-kor',
        dish: 'Vegetable Pulao (Unserved trays)',
        category: 'Cooked Rice & Grains',
        quantity: 12,
        unit: 'kg',
        preparedAt: relDateTime(-1.5),
        storageDetails: 'Insulated steel cambro, covered (sample)',
        handoverStatus: 'Needs Human Review',
        allergens: 'Cashew, ghee (sample)',
        checklist: {
          cleanContainers: true,
          coveredSealed: true,
          timeRecorded: true,
          allergensNoted: true,
          visualCheckByHuman: false,
        },
      },
      {
        id: 'MM-2026-102',
        siteId: 'site-ind',
        dish: 'Sambar & Rice (Packaged)',
        category: 'Curry & Dal',
        quantity: 9,
        unit: 'kg',
        preparedAt: relDateTime(-2.5),
        storageDetails: '',
        handoverStatus: 'Needs Human Review',
        allergens: '',
        checklist: {
          cleanContainers: true,
          coveredSealed: true,
          timeRecorded: true,
          allergensNoted: false,
          visualCheckByHuman: false,
        },
      },
      {
        id: 'MM-2026-103',
        siteId: 'site-jay',
        dish: 'Whole Wheat Bread & Bananas',
        category: 'Bakery & Bread',
        quantity: 15,
        unit: 'kg',
        preparedAt: relDateTime(-4.5),
        storageDetails: 'Sealed dry crates, cool room (sample)',
        handoverStatus: 'Ready for Handover Review',
        allergens: 'Gluten (wheat)',
        checklist: {
          cleanContainers: true,
          coveredSealed: true,
          timeRecorded: true,
          allergensNoted: true,
          visualCheckByHuman: true,
        },
      },
    ],

    rescueTasks: [
      {
        id: 'rsc-101',
        siteId: 'site-kor',
        batchId: 'MM-2026-101',
        title: 'Unserved Vegetable Pulao — Evening Surplus (Sample)',
        category: 'Cooked Rice & Grains',
        quantity: 12,
        unit: 'kg',
        status: 'Needs Human Review',
        priority: 'Urgent',
        isEmergency: true,
        partnerId: 'prt-1',
        volunteerId: '',
        pickupWindow: 'Today 18:30 – 19:30',
        notes: 'Demo urgent request created for testing Emergency Food Rescue Mode.',
        createdAt: relDateTime(-0.5),
        humanConfirmedBy: '',
      },
      {
        id: 'rsc-102',
        siteId: 'site-ind',
        batchId: 'MM-2026-102',
        title: 'Sambar & Rice — Lunch Trays (Sample)',
        category: 'Curry & Dal',
        quantity: 9,
        unit: 'kg',
        status: 'Match Proposed',
        priority: 'Normal',
        isEmergency: false,
        partnerId: 'prt-2',
        volunteerId: 'vol-1',
        pickupWindow: 'Today 16:00 – 17:00',
        notes: 'Suggested match awaiting human confirmation.',
        createdAt: relDateTime(-2),
        humanConfirmedBy: '',
      },
      {
        id: 'rsc-103',
        siteId: 'site-jay',
        batchId: 'MM-2026-103',
        title: 'Bread Loaves & Fruit Crates (Sample)',
        category: 'Bakery & Bread',
        quantity: 15,
        unit: 'kg',
        status: 'Pickup Arranged',
        priority: 'Normal',
        isEmergency: false,
        partnerId: 'prt-1',
        volunteerId: 'vol-2',
        pickupWindow: 'Today 17:00 – 18:15',
        notes: 'Simulated pickup assignment — no real driver contacted.',
        createdAt: relDateTime(-4),
        humanConfirmedBy: 'Kitchen coordinator (demo)',
      },
      {
        id: 'rsc-104',
        siteId: 'site-kor',
        batchId: '',
        title: 'Dry Rice & Dal Donation Pack (Sample)',
        category: 'Dry Staples',
        quantity: 20,
        unit: 'kg',
        status: 'Posted',
        priority: 'Normal',
        isEmergency: false,
        partnerId: '',
        volunteerId: '',
        pickupWindow: 'Tomorrow 10:00 – 12:00',
        notes: 'Sample open listing ready for match review.',
        createdAt: relDateTime(-6),
        humanConfirmedBy: '',
      },
    ],

    exchanges: [
      {
        id: 'exc-1',
        siteId: 'site-jay',
        item: 'Fresh Tomatoes (firm, excess crate)',
        category: 'Vegetables & Produce',
        quantity: 10,
        unit: 'kg',
        availableUntil: relDate(1),
        storage: 'Cool ventilated crate (sample)',
        qualityNotes: 'Staff visual sort needed before exchange.',
        status: 'Available (Human check required)',
      },
      {
        id: 'exc-2',
        siteId: 'site-ind',
        item: 'Sealed Dry Chickpeas (Kabuli Chana)',
        category: 'Dry Staples',
        quantity: 8,
        unit: 'kg',
        availableUntil: relDate(30),
        storage: 'Unopened laminated sacks (sample)',
        qualityNotes: 'Batch label legible; confirm recipient kitchen need.',
        status: 'Available (Human check required)',
      },
    ],

    volunteers: [
      {
        id: 'vol-1',
        name: 'Kiran Rao (Sample)',
        phone: '+91-00000-00101',
        area: 'Koramangala / Indiranagar',
        vehicle: 'Compact Hatchback',
        capacityKg: 30,
        availability: 'Weekdays 16:00–20:00',
        status: 'Available (demo)',
      },
      {
        id: 'vol-2',
        name: 'Meena Kulkarni (Sample)',
        phone: '+91-00000-00102',
        area: 'Jayanagar / BTM',
        vehicle: 'Cargo Two-Wheeler',
        capacityKg: 18,
        availability: 'Daily 11:00–19:00',
        status: 'On Demo Task',
      },
      {
        id: 'vol-3',
        name: 'Arjun Nair (Sample)',
        phone: '+91-00000-00103',
        area: 'Central Bengaluru',
        vehicle: 'Mini Van (insulated box)',
        capacityKg: 75,
        availability: 'Weekends & On-call',
        status: 'Available (demo)',
      },
    ],

    partners: [
      {
        id: 'prt-1',
        name: 'Asha Community Kitchen Trust (Sample)',
        contact: 'Coordinator Desk · +91-00000-00201',
        area: 'Koramangala, Bengaluru',
        hours: '08:00 – 21:00',
        capacityKg: 45,
        categories: ['Cooked Rice & Grains', 'Bakery & Bread', 'Curry & Dal', 'Dry Staples'],
        reviewStatus: 'Profile reviewed',
        notes: 'Sample partner entry. Profile review does not certify food safety.',
      },
      {
        id: 'prt-2',
        name: 'Seva Shelter Dining (Sample)',
        contact: 'Intake Lead · +91-00000-00202',
        area: 'Indiranagar, Bengaluru',
        hours: '11:00 – 20:30',
        capacityKg: 25,
        categories: ['Curry & Dal', 'Cooked Rice & Grains', 'Packed Meals'],
        reviewStatus: 'Review pending',
        notes: 'Sample partner entry awaiting document review by admin.',
      },
      {
        id: 'prt-3',
        name: 'Haritha Youth Meal Bank (Sample)',
        contact: 'Volunteer Desk · +91-00000-00203',
        area: 'Jayanagar, Bengaluru',
        hours: '09:00 – 19:00',
        capacityKg: 35,
        categories: ['Vegetables & Produce', 'Dry Staples', 'Bakery & Bread'],
        reviewStatus: 'Profile entered',
        notes: 'Sample partner entry newly submitted.',
      },
    ],

    incidents: [
      {
        id: 'inc-1',
        siteId: 'site-ind',
        batchId: 'MM-2026-102',
        title: 'Missing storage temperature & allergen note (Sample)',
        severity: 'Medium',
        status: 'Under Human Review',
        reportedBy: 'Shift Coordinator (demo)',
        date: relDate(0),
        details: 'Batch MM-2026-102 was logged without storage note or allergen checklist confirmation. Hold handover pending human review.',
      },
    ],

    pathwayRecords: [
      {
        id: 'pw-1',
        siteId: 'site-jay',
        date: relDate(-2),
        item: 'Vegetable peels & kitchen trim (Sample)',
        quantity: 6.5,
        unit: 'kg',
        pathway: 'composting',
        authorisationChecked: true,
        notes: 'Sample record: campus aerobic compost pit.',
      },
      {
        id: 'pw-2',
        siteId: 'site-kor',
        date: relDate(-1),
        item: 'Expired fresh paneer block (Sample)',
        quantity: 4.5,
        unit: 'kg',
        pathway: 'regulated_disposal',
        authorisationChecked: false,
        notes: 'Sample record: awaiting supervisor sign-off before disposal.',
      },
    ],

    // Strictly separate categories — never summed into a single total!
    impactLedger: [
      {
        id: 'imp-1',
        siteId: 'site-kor',
        date: relDate(-3),
        category: 'predicted',
        quantity: 14.0,
        unit: 'kg',
        source: 'Illustrative demo estimate',
        notes: 'Pre-service surplus forecast (not measured).',
      },
      {
        id: 'imp-2',
        siteId: 'site-kor',
        date: relDate(-3),
        category: 'measured',
        quantity: 9.5,
        unit: 'kg',
        source: 'Sample kitchen scale log',
        notes: 'Directly weighed leftover trays (sample).',
      },
      {
        id: 'imp-3',
        siteId: 'site-ind',
        date: relDate(-2),
        category: 'donated',
        quantity: 11.0,
        unit: 'kg',
        source: 'Sample donor handover log',
        notes: 'Recorded as handed over at kitchen gate (sample).',
      },
      {
        id: 'imp-4',
        siteId: 'site-ind',
        date: relDate(-2),
        category: 'collected',
        quantity: 11.0,
        unit: 'kg',
        source: 'Sample pickup log',
        notes: 'Recorded as picked up (sample simulation).',
      },
      {
        id: 'imp-5',
        siteId: 'site-ind',
        date: relDate(-2),
        category: 'recipient_confirmed',
        quantity: 10.5,
        unit: 'kg',
        source: 'Sample recipient confirmation',
        notes: 'Partner recorded receipt (0.5 kg container variance — sample).',
      },
      {
        id: 'imp-6',
        siteId: 'site-ind',
        date: relDate(-2),
        category: 'estimated_env',
        quantity: 26.3,
        unit: 'kg CO2e (est.)',
        source: 'Illustrative factor estimate (2.5 kg CO2e/kg)',
        notes: 'Rough illustration only — NOT verified carbon accounting.',
      },
      {
        id: 'imp-7',
        siteId: 'site-jay',
        date: relDate(-1),
        category: 'measured',
        quantity: 11.0,
        unit: 'kg',
        source: 'Sample kitchen scale log',
        notes: 'Hostel dinner plate leftover sample.',
      },
      {
        id: 'imp-8',
        siteId: 'site-jay',
        date: relDate(-1),
        category: 'predicted',
        quantity: 10.0,
        unit: 'kg',
        source: 'Illustrative demo estimate',
        notes: 'Rule-based evening surplus estimate.',
      },
    ],

    notifications: [
      {
        id: 'ntf-1',
        siteId: 'site-kor',
        severity: 'red',
        title: 'Urgent rescue request needs human review',
        message: 'Sample request rsc-101 (12 kg Vegetable Pulao) is tagged Urgent / Needs Human Review.',
        link: '#/feature/9',
        read: false,
        createdAt: relDateTime(-0.5),
      },
      {
        id: 'ntf-2',
        siteId: 'site-ind',
        severity: 'amber',
        title: 'Batch MM-2026-102 missing storage & allergen notes',
        message: 'Safety & Rescue Window Engine flagged incomplete metadata pending human review.',
        link: '#/feature/5',
        read: false,
        createdAt: relDateTime(-1.5),
      },
      {
        id: 'ntf-3',
        siteId: 'site-kor',
        severity: 'red',
        title: 'Inventory alert: Paneer expired yesterday',
        message: 'Expiry alert is a scheduling reminder only — not a food-safety certification.',
        link: '#/feature/13',
        read: false,
        createdAt: relDateTime(-3),
      },
      {
        id: 'ntf-4',
        siteId: 'site-ind',
        severity: 'amber',
        title: 'Partner profile review pending',
        message: 'Seva Shelter Dining (Sample) is awaiting admin profile review.',
        link: '#/feature/20',
        read: true,
        createdAt: relDateTime(-8),
      },
    ],
  };
}

export function loadDemoData() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) {
      const seed = createSeedData();
      saveDemoData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sites)) {
      const seed = createSeedData();
      saveDemoData(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

export function saveDemoData(data) {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Meal Mitra: failed to persist demo data to localStorage', err);
    return false;
  }
}

export function resetDemoData() {
  const seed = createSeedData();
  saveDemoData(seed);
  return seed;
}

export function loadPrefs() {
  const defaults = {
    lang: 'en',
    lowBandwidth: false,
    role: 'kitchen',
    siteId: 'all',
    apiBaseUrl: CONFIG.defaultApiBaseUrl,
    forceDemoMode: false,
    sidebarCollapsed: false,
  };
  try {
    const raw = localStorage.getItem(CONFIG.prefsKey);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(CONFIG.prefsKey, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function loadAuthSession() {
  try {
    const raw = localStorage.getItem(CONFIG.authKey);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    return {
      token: parsed?.token || null,
      user: parsed?.user || null,
    };
  } catch {
    return { token: null, user: null };
  }
}

export function saveAuthSession(session) {
  try {
    localStorage.setItem(CONFIG.authKey, JSON.stringify(session || { token: null, user: null }));
  } catch {
    // ignore storage errors
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(CONFIG.authKey);
  } catch {
    // ignore storage errors
  }
}
