-- Add 'skipped' as a valid topic progress status
ALTER TABLE teacher_topic_progress DROP CONSTRAINT IF EXISTS teacher_topic_progress_status_check;
ALTER TABLE teacher_topic_progress ADD CONSTRAINT teacher_topic_progress_status_check 
    CHECK (status IN ('not_started', 'in_progress', 'completed', 'delayed', 'skipped'));
