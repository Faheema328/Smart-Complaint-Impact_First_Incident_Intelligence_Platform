-- =============================================================================
-- SMART COMPLAINT PRIORITIZATION & MANAGEMENT SYSTEM
-- FLYWAY MIGRATION V3: SEED REFERENCE DATA (CATEGORIES & LOCATIONS)
-- Database Target: PostgreSQL / H2 (PostgreSQL Mode)
-- =============================================================================

-- 1. SEED CATEGORIES
INSERT INTO categories (id, code, name, description, default_severity_weight, is_active, created_at, updated_at) VALUES
('c1000000-0000-0000-0000-000000000001', 'SEED_CAT_WATER', 'Water Supply', 'Water leakage, pipe burst, supply outage, or contamination', 1.5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000002', 'SEED_CAT_ELEC', 'Electrical', 'Power failure, short circuit, wire spark, or transformer fault', 1.6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000003', 'SEED_CAT_ROAD', 'Road / Infrastructure', 'Potholes, pavement damage, structural fracture, or pathway issues', 1.3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000004', 'SEED_CAT_SAFE', 'Safety', 'Fire hazard, broken security lock, gas leak, or physical hazard', 1.8, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000005', 'SEED_CAT_FURN', 'Furniture', 'Damaged desks, broken chairs, benches, or classroom furniture', 1.1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000006', 'SEED_CAT_SAN', 'Sanitation / Cleanliness', 'Waste disposal, restroom maintenance, or hygiene services', 1.2, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000007', 'SEED_CAT_NET', 'Internet / Network', 'Campus WiFi failure, LAN cable disruption, or network outage', 1.0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('c1000000-0000-0000-0000-000000000008', 'SEED_CAT_OTHER', 'Other', 'General campus inquiry or unclassified issue', 1.0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 2. SEED LOCATIONS (Dhaanish Ahmed College of Engineering Campus)
INSERT INTO locations (id, code, name, building, block, floor, area_description, is_active, created_at, updated_at) VALUES
('b1000000-0000-0000-0000-000000000001', 'SEED_LOC_BLOCK_A', 'Block A', 'Block A', 'Block A', 'Ground Floor', 'Academic & Administrative Block A', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1000000-0000-0000-0000-000000000002', 'SEED_LOC_BLOCK_B', 'Block B', 'Block B', 'Block B', 'Ground Floor', 'Engineering Department Block B', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1000000-0000-0000-0000-000000000003', 'SEED_LOC_GIRLS_HOSTEL', 'Girls Hostel', 'Girls Hostel', 'Girls Hostel', 'Ground Floor', 'Girls Residential Hostel Complex', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1000000-0000-0000-0000-000000000004', 'SEED_LOC_BOYS_HOSTEL', 'Boys Hostel', 'Boys Hostel', 'Boys Hostel', 'Ground Floor', 'Boys Residential Hostel Complex', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1000000-0000-0000-0000-000000000005', 'SEED_LOC_GARDEN_CAFETERIA', 'Garden Cafeteria', 'Garden Cafeteria', 'Garden Cafeteria', 'Ground Floor', 'Central Campus Dining & Cafeteria', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('b1000000-0000-0000-0000-000000000006', 'SEED_LOC_PARKING', 'Parking Area', 'Parking Area', 'Parking Area', 'Ground Floor', 'Main Campus Vehicle Parking Area', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
