// 25 Predefined Dhaka Zones per PRD FR-TURF-01 & Section 8.2
// Coordinates stored as [longitude, latitude] (GeoJSON order)

export const DHAKA_BOUNDS = {
  minLat: 23.65,
  maxLat: 23.95,
  minLng: 90.3,
  maxLng: 90.55,
  center: { lat: 23.8103, lng: 90.4125 },
  defaultZoom: 12,
};

export const DHAKA_ZONES = [
  { name: 'Bashundhara R/A', coordinates: [90.4316, 23.8191] },
  { name: 'Dhanmondi', coordinates: [90.3742, 23.7461] },
  { name: 'Uttara', coordinates: [90.3984, 23.8759] },
  { name: 'Mirpur', coordinates: [90.3654, 23.8223] },
  { name: 'Gulshan', coordinates: [90.4152, 23.7925] },
  { name: 'Banani', coordinates: [90.4043, 23.7937] },
  { name: 'Badda', coordinates: [90.4254, 23.7805] },
  { name: 'Mohammadpur', coordinates: [90.3587, 23.7654] },
  { name: 'Baridhara', coordinates: [90.4219, 23.8112] },
  { name: 'Nikunja', coordinates: [90.4182, 23.8318] },
  { name: 'Khilkhet', coordinates: [90.4235, 23.8312] },
  { name: 'Khilgaon', coordinates: [90.4241, 23.7563] },
  { name: 'Motijheel', coordinates: [90.4175, 23.733] },
  { name: 'Paltan', coordinates: [90.4122, 23.7361] },
  { name: 'Shahbagh', coordinates: [90.3958, 23.7389] },
  { name: 'Farmgate', coordinates: [90.3886, 23.7561] },
  { name: 'Tejgaon', coordinates: [90.3997, 23.7604] },
  { name: 'Mohakhali', coordinates: [90.4046, 23.7782] },
  { name: 'Rampura', coordinates: [90.4203, 23.7618] },
  { name: 'Banasree', coordinates: [90.4347, 23.7629] },
  { name: 'Aftabnagar', coordinates: [90.4388, 23.7695] },
  { name: 'Wari', coordinates: [90.4186, 23.7191] },
  { name: 'Lalbagh', coordinates: [90.388, 23.7192] },
  { name: 'Jatrabari', coordinates: [90.4342, 23.7104] },
  { name: 'Purbachal', coordinates: [90.489, 23.844] },
];

export const DHAKA_ZONE_NAMES = DHAKA_ZONES.map((z) => z.name);

export const ALLOWED_AMENITIES = [
  'PARKING',
  'CHANGING_ROOM',
  'FLOODLIGHTS',
  'BIBS',
  'BOOT_RENTAL',
  'CAFETERIA',
  'AC_LOUNGE',
  'SHOWER',
  'FIRST_AID',
  'DRINKING_WATER',
];

export const PITCH_FORMATS = ['5-a-side', '6-a-side', '7-a-side', '8-a-side', '9-a-side'];
