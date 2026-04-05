-- Migration: Cloud Storage Integration
-- Created: 2024-03-09
-- Description: Creates tables for cloud storage configuration and file uploads

-- ============================================
-- Table: storage_configs
-- Description: Cloud storage provider configurations per school
-- ============================================
CREATE TABLE storage_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    provider VARCHAR(20) NOT NULL CHECK (provider IN ('s3', 'r2', 'wasabi', 'gcs', 'azure', 'minio')),
    bucket_name VARCHAR(255) NOT NULL,
    region VARCHAR(50),
    access_key VARCHAR(255) NOT NULL,
    secret_key TEXT NOT NULL, -- encrypted
    endpoint_url VARCHAR(500),
    is_default BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_storage_configs_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT uq_storage_configs_bucket_school 
        UNIQUE (school_id, bucket_name, provider)
);

COMMENT ON TABLE storage_configs IS 'Cloud storage provider configurations for each school';
COMMENT ON COLUMN storage_configs.provider IS 'Storage provider: s3, r2 (Cloudflare), wasabi, gcs (Google), azure, minio';
COMMENT ON COLUMN storage_configs.secret_key IS 'Encrypted secret/access key';
COMMENT ON COLUMN storage_configs.endpoint_url IS 'Custom endpoint for S3-compatible services';
COMMENT ON COLUMN storage_configs.is_default IS 'Default storage config for the school';

-- Indexes for storage_configs
CREATE INDEX idx_storage_configs_school ON storage_configs(school_id);
CREATE INDEX idx_storage_configs_provider ON storage_configs(provider);
CREATE INDEX idx_storage_configs_active ON storage_configs(school_id, is_active);
CREATE INDEX idx_storage_configs_default ON storage_configs(school_id, is_default);

-- ============================================
-- Table: file_uploads
-- Description: Uploaded files metadata
-- ============================================
CREATE TABLE file_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    storage_provider VARCHAR(20) NOT NULL,
    bucket VARCHAR(255) NOT NULL,
    file_key VARCHAR(500) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size >= 0),
    mime_type VARCHAR(100) NOT NULL,
    public_url VARCHAR(500),
    uploaded_by UUID,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_file_uploads_school 
        FOREIGN KEY (school_id) REFERENCES saas_schools(id) ON DELETE CASCADE,
    CONSTRAINT fk_file_uploads_user 
        FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT uq_file_uploads_key_bucket 
        UNIQUE (bucket, file_key)
);

COMMENT ON TABLE file_uploads IS 'Metadata for uploaded files across all storage providers';
COMMENT ON COLUMN file_uploads.file_key IS 'Unique key/path in the storage bucket';
COMMENT ON COLUMN file_uploads.public_url IS 'Publicly accessible URL if file is public';
COMMENT ON COLUMN file_uploads.mime_type IS 'MIME type of the file';

-- Indexes for file_uploads
CREATE INDEX idx_file_uploads_school ON file_uploads(school_id);
CREATE INDEX idx_file_uploads_provider ON file_uploads(storage_provider);
CREATE INDEX idx_file_uploads_user ON file_uploads(uploaded_by);
CREATE INDEX idx_file_uploads_created ON file_uploads(created_at);
CREATE INDEX idx_file_uploads_mime ON file_uploads(mime_type);
