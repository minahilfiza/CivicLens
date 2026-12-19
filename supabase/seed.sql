-- CivicLens Initial Reference Seed Data
-- Contains ONLY configurable reference lookups (NO fake reports, users, or news).

-- 1. Cities
INSERT INTO public.cities (code, name, center_lat, center_lng) VALUES
  ('ISB', 'Islamabad', 33.6844, 73.0479),
  ('LHR', 'Lahore',    31.5204, 74.3587),
  ('KHI', 'Karachi',   24.8607, 67.0011)
ON CONFLICT (code) DO NOTHING;

-- 2. Areas (Islamabad: 8, Lahore: 4, Karachi: 4)
WITH c AS (SELECT id, code FROM public.cities)
INSERT INTO public.areas (city_id, name, center_lat, center_lng) VALUES
  -- Islamabad
  ((SELECT id FROM c WHERE code = 'ISB'), 'F-6',             33.7294, 73.0762),
  ((SELECT id FROM c WHERE code = 'ISB'), 'F-7',             33.7215, 73.0561),
  ((SELECT id FROM c WHERE code = 'ISB'), 'F-8',             33.7117, 73.0389),
  ((SELECT id FROM c WHERE code = 'ISB'), 'F-10',            33.6913, 73.0125),
  ((SELECT id FROM c WHERE code = 'ISB'), 'G-9',             33.6889, 73.0352),
  ((SELECT id FROM c WHERE code = 'ISB'), 'G-10',            33.6795, 73.0169),
  ((SELECT id FROM c WHERE code = 'ISB'), 'G-11',            33.6699, 72.9990),
  ((SELECT id FROM c WHERE code = 'ISB'), 'I-8',             33.6666, 73.0748),
  -- Lahore
  ((SELECT id FROM c WHERE code = 'LHR'), 'Gulberg',         31.5117, 74.3510),
  ((SELECT id FROM c WHERE code = 'LHR'), 'Johar Town',      31.4697, 74.2728),
  ((SELECT id FROM c WHERE code = 'LHR'), 'Model Town',      31.4836, 74.3168),
  ((SELECT id FROM c WHERE code = 'LHR'), 'DHA',             31.4718, 74.4060),
  -- Karachi
  ((SELECT id FROM c WHERE code = 'KHI'), 'Clifton',         24.8138, 67.0300),
  ((SELECT id FROM c WHERE code = 'KHI'), 'Gulshan-e-Iqbal', 24.9200, 67.0933),
  ((SELECT id FROM c WHERE code = 'KHI'), 'DHA',             24.8043, 67.0585),
  ((SELECT id FROM c WHERE code = 'KHI'), 'Saddar',          24.8607, 67.0289)
ON CONFLICT (city_id, name) DO NOTHING;

-- 3. Exact 11 Civic Issue Categories
INSERT INTO public.categories (code, name, description, min_severity, duplicate_radius_m) VALUES
  ('OPEN_MANHOLE',             'Open Manhole',             'Uncovered or broken manhole posing a fall or vehicle hazard.',             5, 50),
  ('EXPOSED_ELECTRICAL_WIRES', 'Exposed Electrical Wires', 'Hanging, snapped, or uninsulated electrical cables near public spaces.',  5, 60),
  ('FALLEN_TREE',              'Fallen Tree',              'Downed tree or heavy branch blocking a road, footpath, or park.',          4, 80),
  ('UNSAFE_CONSTRUCTION_SITE', 'Unsafe Construction Site', 'Unbarricaded excavation, falling debris, or unsafe scaffolding.',           4, 100),
  ('WATER_PIPELINE_LEAKAGE',   'Water Pipeline Leakage',   'Burst or leaking clean-water pipe wasting water or flooding streets.',     3, 120),
  ('DAMAGED_ROAD_FOOTPATH',    'Damaged Road / Footpath',  'Potholes, cracked asphalt, sunken road, or broken pedestrian footpath.',   2, 100),
  ('GARBAGE_OVERFLOW',         'Garbage Overflow',         'Overflowing bins, uncollected waste piles, or illegal dumping.',           2, 120),
  ('STREETLIGHT_FAILURE',      'Streetlight Failure',      'Dark street, flickering lamp, or broken public lighting pole.',            2, 150),
  ('DAMAGED_TRAFFIC_SIGN',     'Damaged Traffic Sign',     'Bent, missing, obscured, or unreadable traffic or directional sign.',      2, 75),
  ('DAMAGED_BUS_STOP',         'Damaged Bus Stop',         'Broken shelter, missing seating, or damaged transit stop structure.',      2, 75),
  ('DAMAGED_PARK_PLAYGROUND',  'Damaged Park / Playground','Broken swings, damaged benches, or unsafe public park facilities.',        1, 150)
ON CONFLICT (code) DO NOTHING;

-- 4. Configurable Starter Departments (NOT live external government API connections)
INSERT INTO public.departments (code, name, description, responsible_categories, is_officially_connected) VALUES
  ('WASA_WATER',   'Water Authority / WASA', 'Configurable starter department for clean water pipeline leaks and supply issues.',
    ARRAY['WATER_PIPELINE_LEAKAGE'], FALSE),
  ('WASTE_MGMT',   'Waste Management',       'Configurable starter department for sanitation, bins, and garbage overflow.',
    ARRAY['GARBAGE_OVERFLOW'], FALSE),
  ('MUNICIPAL',    'Municipal Services',     'Configurable starter department for parks, trees, bus stops, and unsafe sites.',
    ARRAY['FALLEN_TREE', 'UNSAFE_CONSTRUCTION_SITE', 'DAMAGED_BUS_STOP', 'DAMAGED_PARK_PLAYGROUND'], FALSE),
  ('ROADS',        'Road Maintenance',       'Configurable starter department for roads, footpaths, potholes, and traffic signs.',
    ARRAY['DAMAGED_ROAD_FOOTPATH', 'DAMAGED_TRAFFIC_SIGN'], FALSE),
  ('ELECTRICITY',  'Electricity Services',   'Configurable starter department for streetlight failures and exposed wiring.',
    ARRAY['STREETLIGHT_FAILURE', 'EXPOSED_ELECTRICAL_WIRES'], FALSE),
  ('SEWERAGE',     'Sewerage Services',      'Configurable starter department for open manholes and drainage cover repairs.',
    ARRAY['OPEN_MANHOLE'], FALSE)
ON CONFLICT (code) DO NOTHING;

-- 5. Default city-wide routing rules connecting the 11 categories to starter departments
INSERT INTO public.routing_rules (city_id, area_id, category_id, department_id, priority, notes)
SELECT
  ct.id,
  NULL,
  cat.id,
  d.id,
  100,
  'Default configurable city-wide routing rule'
FROM public.cities ct
CROSS JOIN public.categories cat
JOIN public.departments d ON cat.code = ANY(d.responsible_categories)
WHERE NOT EXISTS (
  SELECT 1 FROM public.routing_rules rr
  WHERE rr.city_id = ct.id AND rr.area_id IS NULL AND rr.category_id = cat.id
);

-- 6. Default non-secret system settings
INSERT INTO public.system_settings (key, value, description) VALUES
  ('report_daily_limit', '10'::jsonb, 'Maximum reports an authenticated citizen may submit per 24 hours.'),
  ('duplicate_window_days', '30'::jsonb, 'Lookback window in days for duplicate report detection.'),
  ('verification_timeout_days', '7'::jsonb, 'Days before an unverified repair closes without citizen confirmation.')
ON CONFLICT (key) DO NOTHING;
