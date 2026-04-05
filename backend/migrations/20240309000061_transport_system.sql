-- Transport Management System Migration
-- Created: 2024-03-09

-- ============================================
-- Table: transport_routes
-- ============================================
CREATE TABLE transport_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_name VARCHAR(100) NOT NULL,
    route_code VARCHAR(20) UNIQUE NOT NULL,
    start_point VARCHAR(200) NOT NULL,
    end_point VARCHAR(200) NOT NULL,
    distance_km DECIMAL(8, 2) CHECK (distance_km >= 0),
    estimated_time INTEGER CHECK (estimated_time > 0), -- in minutes
    stops_count INTEGER DEFAULT 0 CHECK (stops_count >= 0),
    fare_amount DECIMAL(10, 2) CHECK (fare_amount >= 0),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE transport_routes IS 'Stores transport route definitions';
COMMENT ON COLUMN transport_routes.estimated_time IS 'Estimated travel time in minutes';
COMMENT ON COLUMN transport_routes.stops_count IS 'Total number of stops on this route';

CREATE INDEX idx_transport_routes_active ON transport_routes(is_active);
CREATE INDEX idx_transport_routes_code ON transport_routes(route_code);

-- ============================================
-- Table: transport_vehicles
-- ============================================
CREATE TABLE transport_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_number VARCHAR(30) UNIQUE NOT NULL,
    vehicle_type VARCHAR(30) NOT NULL CHECK (vehicle_type IN ('bus', 'van', 'mini_bus', 'car', 'other')),
    make VARCHAR(50),
    model VARCHAR(50),
    year INTEGER CHECK (year >= 1900 AND year <= EXTRACT(YEAR FROM CURRENT_DATE) + 1),
    capacity INTEGER CHECK (capacity > 0),
    registration_number VARCHAR(50) UNIQUE,
    insurance_expiry DATE,
    permit_expiry DATE,
    gps_device_id VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE transport_vehicles IS 'Stores vehicle fleet information';
COMMENT ON COLUMN transport_vehicles.vehicle_type IS 'Type of vehicle: bus, van, mini_bus, car, other';
COMMENT ON COLUMN transport_vehicles.gps_device_id IS 'GPS tracking device identifier';

CREATE INDEX idx_transport_vehicles_active ON transport_vehicles(is_active);
CREATE INDEX idx_transport_vehicles_type ON transport_vehicles(vehicle_type);
CREATE INDEX idx_transport_vehicles_insurance ON transport_vehicles(insurance_expiry);
CREATE INDEX idx_transport_vehicles_permit ON transport_vehicles(permit_expiry);

-- ============================================
-- Table: transport_route_stops
-- ============================================
CREATE TABLE transport_route_stops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    stop_name VARCHAR(200) NOT NULL,
    stop_order INTEGER NOT NULL CHECK (stop_order > 0),
    landmark VARCHAR(200),
    pickup_time TIME,
    drop_time TIME,
    fare_from_start DECIMAL(10, 2) DEFAULT 0 CHECK (fare_from_start >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(route_id, stop_order)
);

COMMENT ON TABLE transport_route_stops IS 'Stores individual stops for each route';
COMMENT ON COLUMN transport_route_stops.stop_order IS 'Sequence order of the stop on the route';
COMMENT ON COLUMN transport_route_stops.fare_from_start IS 'Fare from starting point to this stop';

CREATE INDEX idx_route_stops_route_id ON transport_route_stops(route_id);
CREATE INDEX idx_route_stops_order ON transport_route_stops(route_id, stop_order);

-- ============================================
-- Table: transport_vehicle_routes
-- ============================================
CREATE TABLE transport_vehicle_routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    attendant_id UUID REFERENCES users(id) ON DELETE SET NULL,
    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

COMMENT ON TABLE transport_vehicle_routes IS 'Maps vehicles to routes with drivers and attendants';
COMMENT ON COLUMN transport_vehicle_routes.driver_id IS 'Reference to users table for driver';
COMMENT ON COLUMN transport_vehicle_routes.attendant_id IS 'Reference to users table for attendant';

CREATE INDEX idx_vehicle_routes_vehicle ON transport_vehicle_routes(vehicle_id);
CREATE INDEX idx_vehicle_routes_route ON transport_vehicle_routes(route_id);
CREATE INDEX idx_vehicle_routes_driver ON transport_vehicle_routes(driver_id);
CREATE INDEX idx_vehicle_routes_active ON transport_vehicle_routes(is_active);
CREATE INDEX idx_vehicle_routes_effective ON transport_vehicle_routes(effective_from, effective_to);

-- ============================================
-- Table: transport_assignments
-- ============================================
CREATE TABLE transport_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    route_id UUID NOT NULL REFERENCES transport_routes(id) ON DELETE CASCADE,
    stop_id UUID REFERENCES transport_route_stops(id) ON DELETE SET NULL,
    vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE SET NULL,
    academic_term_id UUID REFERENCES academic_terms(id) ON DELETE SET NULL,
    fare_amount DECIMAL(10, 2) NOT NULL CHECK (fare_amount >= 0),
    pickup_time TIME,
    drop_time TIME,
    assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE transport_assignments IS 'Student transport assignments and subscriptions';
COMMENT ON COLUMN transport_assignments.status IS 'Assignment status: active, inactive, suspended, cancelled';

CREATE INDEX idx_transport_assignments_student ON transport_assignments(student_id);
CREATE INDEX idx_transport_assignments_route ON transport_assignments(route_id);
CREATE INDEX idx_transport_assignments_vehicle ON transport_assignments(vehicle_id);
CREATE INDEX idx_transport_assignments_term ON transport_assignments(academic_term_id);
CREATE INDEX idx_transport_assignments_status ON transport_assignments(status);
CREATE INDEX idx_transport_assignments_stop ON transport_assignments(stop_id);

-- ============================================
-- Table: transport_maintenance
-- ============================================
CREATE TABLE transport_maintenance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
    maintenance_type VARCHAR(50) NOT NULL CHECK (maintenance_type IN ('routine', 'repair', 'inspection', 'tire_change', 'oil_change', 'other')),
    description TEXT,
    cost DECIMAL(12, 2) CHECK (cost >= 0),
    service_date DATE NOT NULL DEFAULT CURRENT_DATE,
    next_service_date DATE,
    service_center VARCHAR(200),
    status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CHECK (next_service_date IS NULL OR next_service_date >= service_date)
);

COMMENT ON TABLE transport_maintenance IS 'Vehicle maintenance records and service history';
COMMENT ON COLUMN transport_maintenance.maintenance_type IS 'Type: routine, repair, inspection, tire_change, oil_change, other';

CREATE INDEX idx_maintenance_vehicle ON transport_maintenance(vehicle_id);
CREATE INDEX idx_maintenance_date ON transport_maintenance(service_date);
CREATE INDEX idx_maintenance_next ON transport_maintenance(next_service_date);
CREATE INDEX idx_maintenance_status ON transport_maintenance(status);
CREATE INDEX idx_maintenance_type ON transport_maintenance(maintenance_type);

-- ============================================
-- Table: transport_fuel_logs
-- ============================================
CREATE TABLE transport_fuel_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
    fuel_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_liters DECIMAL(8, 2) NOT NULL CHECK (quantity_liters > 0),
    cost DECIMAL(10, 2) CHECK (cost >= 0),
    odometer_reading INTEGER CHECK (odometer_reading >= 0),
    fuel_station VARCHAR(200),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE transport_fuel_logs IS 'Fuel consumption and refueling records';

CREATE INDEX idx_fuel_logs_vehicle ON transport_fuel_logs(vehicle_id);
CREATE INDEX idx_fuel_logs_date ON transport_fuel_logs(fuel_date);
CREATE INDEX idx_fuel_logs_vehicle_date ON transport_fuel_logs(vehicle_id, fuel_date);

-- ============================================
-- Table: transport_settings
-- ============================================
CREATE TABLE transport_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    default_fare DECIMAL(10, 2) DEFAULT 0 CHECK (default_fare >= 0),
    late_fee DECIMAL(10, 2) DEFAULT 0 CHECK (late_fee >= 0),
    cancellation_policy TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE transport_settings IS 'Transport module configuration settings';
COMMENT ON COLUMN transport_settings.cancellation_policy IS 'Policy text for transport cancellation';

-- Insert default settings row (only one row allowed)
CREATE UNIQUE INDEX idx_transport_settings_single ON transport_settings((id IS NOT NULL));

-- ============================================
-- Triggers for updated_at timestamps
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON transport_routes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_vehicles_updated_at BEFORE UPDATE ON transport_vehicles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_route_stops_updated_at BEFORE UPDATE ON transport_route_stops
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_vehicle_routes_updated_at BEFORE UPDATE ON transport_vehicle_routes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_assignments_updated_at BEFORE UPDATE ON transport_assignments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_maintenance_updated_at BEFORE UPDATE ON transport_maintenance
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_settings_updated_at BEFORE UPDATE ON transport_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Insert default settings
-- ============================================
INSERT INTO transport_settings (default_fare, late_fee, cancellation_policy)
VALUES (0, 0, 'Standard cancellation policy applies. Contact transport office for details.');
