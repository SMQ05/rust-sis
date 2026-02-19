-- Enable RLS extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Master tenant table (in public schema)
CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    subdomain VARCHAR(63) UNIQUE NOT NULL,  -- school.sis-platform.com
    name VARCHAR(255) NOT NULL,
    subscription_tier VARCHAR(50) CHECK (subscription_tier IN ('free', 'starter', 'professional', 'enterprise')),
    feature_flags JSONB DEFAULT '{}',
    db_schema VARCHAR(63) NOT NULL,         -- schema_name: tenant_abc123
    api_key_encrypted TEXT,                 -- Envelope encrypted notification key
    created_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ                  -- Soft delete at tenant level
);

-- Template schema function (creates isolated schema per school)
CREATE OR REPLACE FUNCTION create_tenant_schema(tenant_id UUID)
RETURNS VOID AS $$
DECLARE
    schema_name VARCHAR(63);
BEGIN
    SELECT 'tenant_' || replace(tenant_id::text, '-', '_') INTO schema_name;
    
    -- Create isolated schema
    EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', schema_name);
    
    -- Create tenant tables within schema
    -- USERS TABLE
    EXECUTE format('
        CREATE TABLE IF NOT EXISTS %I.users (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(50) CHECK (role IN (''business_owner'', ''campus_head'', ''institute_owner'', ''admin'', ''teacher'', ''parent'', ''student'')),
            delegated_by UUID,
            status VARCHAR(20) DEFAULT ''active'',
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            deleted_at TIMESTAMPTZ,
            deleted_by UUID
        );
        
        -- Enable RLS on users
        ALTER TABLE %I.users ENABLE ROW LEVEL SECURITY;
        
        -- Policy: Users can only see their own tenant (enforced via app context)
        DROP POLICY IF EXISTS tenant_isolation ON %I.users;
        CREATE POLICY tenant_isolation ON %I.users 
            USING (true); -- Actual filtering happens via application layer + schema routing
    ', schema_name, schema_name, schema_name, schema_name);

    -- ACADEMIC RECORDS TABLE
    EXECUTE format('
        CREATE TABLE IF NOT EXISTS %I.academic_records (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            student_id UUID NOT NULL,
            record_type VARCHAR(50), -- grade, assignment, mcq, homework
            data JSONB NOT NULL,
            created_by UUID NOT NULL, -- Must be teacher
            created_at TIMESTAMPTZ DEFAULT NOW(),
            modified_by UUID,
            modified_at TIMESTAMPTZ
        );
        
        -- Critical: Only teachers can write academic data
        ALTER TABLE %I.academic_records ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS academic_write_protection ON %I.academic_records;
        CREATE POLICY academic_write_protection ON %I.academic_records
            FOR ALL TO PUBLIC
            USING (
                EXISTS (
                    SELECT 1 FROM %I.users u 
                    WHERE u.id = current_setting(''app.current_user_id'', true)::UUID 
                    AND u.role = ''teacher''
                )
            );
    ', schema_name, schema_name, schema_name, schema_name, schema_name);
    
    -- Update tenant record with schema name
    UPDATE tenants SET db_schema = schema_name WHERE id = tenant_id;
END;
$$ LANGUAGE plpgsql;
