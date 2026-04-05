-- Migration: Lesson Planning - Topics and Resources
-- Created: 2024-03-09
-- Description: Creates tables for lesson plan topics, subtopics, and associated resources

-- ============================================
-- Table: lesson_plan_topics
-- Description: Topics within a lesson plan
-- ============================================
CREATE TABLE lesson_plan_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_plan_id UUID NOT NULL,
    topic_title VARCHAR(255) NOT NULL,
    topic_description TEXT,
    estimated_minutes INTEGER CHECK (estimated_minutes > 0),
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_completed BOOLEAN NOT NULL DEFAULT false,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_lesson_plan_topics_plan 
        FOREIGN KEY (lesson_plan_id) REFERENCES lesson_plans(id) ON DELETE CASCADE
);

COMMENT ON TABLE lesson_plan_topics IS 'Individual topics within a lesson plan';
COMMENT ON COLUMN lesson_plan_topics.estimated_minutes IS 'Estimated time to cover this topic';
COMMENT ON COLUMN lesson_plan_topics.sort_order IS 'Display order within the lesson plan';
COMMENT ON COLUMN lesson_plan_topics.is_completed IS 'Whether this topic has been covered in class';

-- Indexes for lesson_plan_topics
CREATE INDEX idx_lesson_plan_topics_plan ON lesson_plan_topics(lesson_plan_id);
CREATE INDEX idx_lesson_plan_topics_sort ON lesson_plan_topics(lesson_plan_id, sort_order);
CREATE INDEX idx_lesson_plan_topics_completed ON lesson_plan_topics(is_completed);

-- ============================================
-- Table: lesson_plan_subtopics
-- Description: Subtopics under each topic
-- ============================================
CREATE TABLE lesson_plan_subtopics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    topic_id UUID NOT NULL,
    subtopic_title VARCHAR(255) NOT NULL,
    content TEXT,
    teaching_aids JSONB DEFAULT '[]',
    activities JSONB DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_lesson_plan_subtopics_topic 
        FOREIGN KEY (topic_id) REFERENCES lesson_plan_topics(id) ON DELETE CASCADE
);

COMMENT ON TABLE lesson_plan_subtopics IS 'Subtopics within a lesson plan topic';
COMMENT ON COLUMN lesson_plan_subtopics.teaching_aids IS 'Array of teaching aids: whiteboard, projector, charts, etc.';
COMMENT ON COLUMN lesson_plan_subtopics.activities IS 'Array of classroom activities with description and duration';

-- Indexes for lesson_plan_subtopics
CREATE INDEX idx_lesson_plan_subtopics_topic ON lesson_plan_subtopics(topic_id);
CREATE INDEX idx_lesson_plan_subtopics_sort ON lesson_plan_subtopics(topic_id, sort_order);

-- ============================================
-- Table: lesson_resources
-- Description: Resources attached to lesson plans
-- ============================================
CREATE TABLE lesson_resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_plan_id UUID NOT NULL,
    resource_type VARCHAR(50) NOT NULL CHECK (resource_type IN ('document', 'video', 'image', 'audio', 'link', 'presentation', 'worksheet', 'quiz')),
    resource_title VARCHAR(255) NOT NULL,
    file_url VARCHAR(500),
    external_link VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_lesson_resources_plan 
        FOREIGN KEY (lesson_plan_id) REFERENCES lesson_plans(id) ON DELETE CASCADE,
    CONSTRAINT chk_resource_source 
        CHECK (file_url IS NOT NULL OR external_link IS NOT NULL)
);

COMMENT ON TABLE lesson_resources IS 'Resources and materials associated with lesson plans';
COMMENT ON COLUMN lesson_resources.resource_type IS 'Type of resource: document, video, image, audio, link, presentation, worksheet, quiz';
COMMENT ON COLUMN lesson_resources.file_url IS 'Internal file URL if uploaded';
COMMENT ON COLUMN lesson_resources.external_link IS 'External URL if resource is hosted elsewhere';

-- Indexes for lesson_resources
CREATE INDEX idx_lesson_resources_plan ON lesson_resources(lesson_plan_id);
CREATE INDEX idx_lesson_resources_type ON lesson_resources(resource_type);
