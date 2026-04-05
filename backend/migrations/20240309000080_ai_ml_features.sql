-- AI/ML Features Module Migration
-- Created: 2024-03-09
-- Description: Machine Learning models, predictions, recommendations, and AI-powered features

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- Table: ml_models
-- Stores trained machine learning model metadata and configuration
-- ============================================
CREATE TABLE IF NOT EXISTS ml_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Model Identification
    model_name VARCHAR(200) NOT NULL,
    model_version VARCHAR(50) NOT NULL DEFAULT '1.0.0',
    model_type VARCHAR(30) NOT NULL CHECK (model_type IN ('prediction', 'classification', 'clustering', 'recommendation')),
    
    -- Model Description
    description TEXT,
    algorithm VARCHAR(100) NOT NULL,
    -- Examples: 'random_forest', 'xgboost', 'neural_network', 'linear_regression', 'kmeans', 'collaborative_filtering'
    
    -- Feature Configuration
    feature_columns JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"name": "attendance_rate", "type": "numeric", "importance": 0.85}]
    
    hyperparameters JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {"n_estimators": 100, "max_depth": 10, "learning_rate": 0.1}
    
    -- Training Configuration
    training_data_query TEXT,
    -- SQL query used to extract training data
    
    -- Performance Metrics
    accuracy_score DECIMAL(5, 4),
    -- 0.0000 to 1.0000 representing 0% to 100%
    precision_score DECIMAL(5, 4),
    recall_score DECIMAL(5, 4),
    f1_score DECIMAL(5, 4),
    
    -- Model Status
    is_active BOOLEAN DEFAULT TRUE,
    deployed_at TIMESTAMPTZ,
    
    -- Metadata
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, model_name, model_version)
);

-- Indexes for ml_models
CREATE INDEX idx_ml_models_school_id ON ml_models(school_id);
CREATE INDEX idx_ml_models_type ON ml_models(model_type);
CREATE INDEX idx_ml_models_algorithm ON ml_models(algorithm);
CREATE INDEX idx_ml_models_active ON ml_models(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_ml_models_accuracy ON ml_models(accuracy_score) WHERE accuracy_score IS NOT NULL;
CREATE INDEX idx_ml_models_deployed_at ON ml_models(deployed_at);

-- Comments for ml_models
COMMENT ON TABLE ml_models IS 'Stores trained machine learning model metadata, configurations, and performance metrics';
COMMENT ON COLUMN ml_models.model_type IS 'Type of ML task: prediction (regression), classification, clustering, or recommendation';
COMMENT ON COLUMN ml_models.algorithm IS 'ML algorithm used: random_forest, xgboost, neural_network, etc.';
COMMENT ON COLUMN ml_models.feature_columns IS 'JSON array of feature column definitions with name, type, and importance';
COMMENT ON COLUMN ml_models.hyperparameters IS 'JSON object containing model hyperparameters used during training';
COMMENT ON COLUMN ml_models.training_data_query IS 'SQL query template used to extract training dataset';
COMMENT ON COLUMN ml_models.accuracy_score IS 'Model accuracy score (0.0000 to 1.0000)';

-- ============================================
-- Table: ml_predictions
-- Stores individual predictions made by ML models
-- ============================================
CREATE TABLE IF NOT EXISTS ml_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Model Reference
    model_id UUID NOT NULL REFERENCES ml_models(id) ON DELETE CASCADE,
    
    -- Target Entity
    entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN ('student', 'course', 'exam', 'staff', 'class')),
    entity_id UUID NOT NULL,
    
    -- Input/Output
    input_features JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {"attendance_rate": 0.85, "avg_grade": 78.5, "assignments_completed": 15}
    
    predicted_value TEXT NOT NULL,
    -- Can be numeric (grade prediction), string (classification), or JSON for complex predictions
    
    confidence_score DECIMAL(5, 4),
    -- 0.0000 to 1.0000 representing prediction confidence
    
    -- Validation
    actual_value TEXT,
    -- Ground truth value for validation after the event occurs
    
    prediction_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    validated_at TIMESTAMPTZ,
    is_correct BOOLEAN,
    -- True if prediction matches actual_value, False otherwise
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for ml_predictions
CREATE INDEX idx_ml_predictions_model_id ON ml_predictions(model_id);
CREATE INDEX idx_ml_predictions_entity ON ml_predictions(entity_type, entity_id);
CREATE INDEX idx_ml_predictions_date ON ml_predictions(prediction_date);
CREATE INDEX idx_ml_predictions_validated ON ml_predictions(validated_at) WHERE validated_at IS NULL;
CREATE INDEX idx_ml_predictions_confidence ON ml_predictions(confidence_score) WHERE confidence_score IS NOT NULL;

-- Comments for ml_predictions
COMMENT ON TABLE ml_predictions IS 'Stores individual predictions generated by ML models with input features and outputs';
COMMENT ON COLUMN ml_predictions.entity_type IS 'Type of entity being predicted: student, course, exam, staff, or class';
COMMENT ON COLUMN ml_predictions.input_features IS 'JSON object containing all feature values used for this prediction';
COMMENT ON COLUMN ml_predictions.confidence_score IS 'Model confidence in the prediction (0.0000 to 1.0000)';
COMMENT ON COLUMN ml_predictions.actual_value IS 'Ground truth value recorded after the predicted event occurs for model validation';

-- ============================================
-- Table: student_at_risk_predictions
-- Specialized table for student dropout/attrition risk predictions
-- ============================================
CREATE TABLE IF NOT EXISTS student_at_risk_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Student Reference
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Risk Assessment
    risk_level VARCHAR(10) NOT NULL CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
    risk_score DECIMAL(5, 4) NOT NULL CHECK (risk_score >= 0 AND risk_score <= 1),
    
    risk_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [
    --   {"factor": "low_attendance", "weight": 0.35, "description": "Attendance below 75%"},
    --   {"factor": "poor_grades", "weight": 0.25, "description": "Failing 2+ subjects"}
    -- ]
    
    predicted_dropout_date DATE,
    -- AI prediction of when student might drop out if no intervention
    
    recommended_interventions JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [
    --   {"type": "counseling", "priority": "high", "description": "Schedule counseling session"},
    --   {"type": "academic_support", "priority": "medium", "description": "Assign tutor for Math"}
    -- ]
    
    -- Review Process
    accuracy_reviewed BOOLEAN DEFAULT FALSE,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    
    -- Metadata
    prediction_batch_id UUID,
    -- Groups predictions made in the same batch run
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, student_id, created_at)
);

-- Indexes for student_at_risk_predictions
CREATE INDEX idx_at_risk_school_id ON student_at_risk_predictions(school_id);
CREATE INDEX idx_at_risk_student_id ON student_at_risk_predictions(student_id);
CREATE INDEX idx_at_risk_level ON student_at_risk_predictions(risk_level);
CREATE INDEX idx_at_risk_high ON student_at_risk_predictions(student_id) 
    WHERE risk_level = 'high';
CREATE INDEX idx_at_risk_critical ON student_at_risk_predictions(student_id) 
    WHERE risk_level = 'critical';
CREATE INDEX idx_at_risk_not_reviewed ON student_at_risk_predictions(school_id) 
    WHERE accuracy_reviewed = FALSE;
CREATE INDEX idx_at_risk_predicted_date ON student_at_risk_predictions(predicted_dropout_date) 
    WHERE predicted_dropout_date IS NOT NULL;

-- Comments for student_at_risk_predictions
COMMENT ON TABLE student_at_risk_predictions IS 'Specialized predictions for identifying students at risk of dropping out';
COMMENT ON COLUMN student_at_risk_predictions.risk_level IS 'Risk category: low (<0.3), medium (0.3-0.6), high (0.6-0.8), critical (>0.8)';
COMMENT ON COLUMN student_at_risk_predictions.risk_factors IS 'JSON array of contributing risk factors with weights and descriptions';
COMMENT ON COLUMN student_at_risk_predictions.recommended_interventions IS 'AI-suggested intervention strategies with priorities';

-- ============================================
-- Table: grade_predictions
-- Predictions for student grades in specific subjects/exams
-- ============================================
CREATE TABLE IF NOT EXISTS grade_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- References
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
    exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
    
    -- Prediction Details
    predicted_grade DECIMAL(5, 2) NOT NULL,
    predicted_letter_grade VARCHAR(5),
    -- e.g., 'A+', 'B', 'C-', 'F'
    
    -- Confidence Interval
    confidence_low DECIMAL(5, 2),
    confidence_high DECIMAL(5, 2),
    -- 95% confidence interval for the prediction
    
    influencing_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [
    --   {"factor": "historical_avg", "impact": 0.40, "value": 82.5},
    --   {"factor": "attendance", "impact": 0.25, "value": 0.88},
    --   {"factor": "assignment_scores", "impact": 0.35, "value": 79.0}
    -- ]
    
    prediction_basis VARCHAR(30) NOT NULL CHECK (prediction_basis IN ('historical', 'similar_students', 'current_performance', 'mixed')),
    -- Indicates what data primarily influenced this prediction
    
    -- Model Reference
    model_id UUID REFERENCES ml_models(id) ON DELETE SET NULL,
    
    -- Actual Result (for validation)
    actual_grade DECIMAL(5, 2),
    prediction_error DECIMAL(5, 2),
    -- calculated as ABS(predicted_grade - actual_grade)
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, student_id, subject_id, exam_id, created_at)
);

-- Indexes for grade_predictions
CREATE INDEX idx_grade_pred_school_id ON grade_predictions(school_id);
CREATE INDEX idx_grade_pred_student_id ON grade_predictions(student_id);
CREATE INDEX idx_grade_pred_subject_id ON grade_predictions(subject_id);
CREATE INDEX idx_grade_pred_exam_id ON grade_predictions(exam_id);
CREATE INDEX idx_grade_pred_basis ON grade_predictions(prediction_basis);
CREATE INDEX idx_grade_pred_model_id ON grade_predictions(model_id);
CREATE INDEX idx_grade_pred_recent ON grade_predictions(student_id, created_at DESC);

-- Comments for grade_predictions
COMMENT ON TABLE grade_predictions IS 'AI-generated grade predictions for students in specific subjects and exams';
COMMENT ON COLUMN grade_predictions.predicted_grade IS 'Numeric grade prediction (e.g., 85.5)';
COMMENT ON COLUMN grade_predictions.confidence_low IS 'Lower bound of 95% confidence interval';
COMMENT ON COLUMN grade_predictions.confidence_high IS 'Upper bound of 95% confidence interval';
COMMENT ON COLUMN grade_predictions.influencing_factors IS 'Feature importance breakdown showing what influenced the prediction';
COMMENT ON COLUMN grade_predictions.prediction_basis IS 'Primary data source: historical grades, similar students, current performance, or mixed';

-- ============================================
-- Table: course_recommendations
-- AI-recommended courses for students
-- ============================================
CREATE TABLE IF NOT EXISTS course_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- References
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    recommended_course_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    
    -- Recommendation Details
    recommendation_reason VARCHAR(30) NOT NULL CHECK (recommendation_reason IN (
        'prerequisite_career', 'skill_gap', 'popular', 'peer_choice', 
        'academic_strength', 'interest_match', 'graduation_requirement'
    )),
    
    relevance_score DECIMAL(5, 4) NOT NULL CHECK (relevance_score >= 0 AND relevance_score <= 1),
    -- 0.0000 to 1.0000 overall relevance
    
    predicted_success_rate DECIMAL(5, 4) NOT NULL CHECK (predicted_success_rate >= 0 AND predicted_success_rate <= 1),
    -- AI-predicted probability of student success in this course
    
    -- Recommendation Rationale
    rationale JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {
    --   "career_alignment": 0.85,
    --   "prerequisites_met": ["Math 101", "Physics 101"],
    --   "peer_enrollment_rate": 0.72
    -- }
    
    -- Student Response
    is_accepted BOOLEAN,
    -- NULL = pending, TRUE = accepted, FALSE = rejected
    accepted_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    -- Model Reference
    model_id UUID REFERENCES ml_models(id) ON DELETE SET NULL,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, student_id, recommended_course_id, created_at)
);

-- Indexes for course_recommendations
CREATE INDEX idx_course_rec_school_id ON course_recommendations(school_id);
CREATE INDEX idx_course_rec_student_id ON course_recommendations(student_id);
CREATE INDEX idx_course_rec_course_id ON course_recommendations(recommended_course_id);
CREATE INDEX idx_course_rec_reason ON course_recommendations(recommendation_reason);
CREATE INDEX idx_course_rec_relevance ON course_recommendations(relevance_score DESC);
CREATE INDEX idx_course_rec_pending ON course_recommendations(student_id) WHERE is_accepted IS NULL;
CREATE INDEX idx_course_rec_accepted ON course_recommendations(student_id) WHERE is_accepted = TRUE;

-- Comments for course_recommendations
COMMENT ON TABLE course_recommendations IS 'AI-generated course recommendations for students with rationale';
COMMENT ON COLUMN course_recommendations.recommendation_reason IS 'Primary reason: prerequisite_career, skill_gap, popular, peer_choice, etc.';
COMMENT ON COLUMN course_recommendations.relevance_score IS 'Overall recommendation relevance (0.0000 to 1.0000)';
COMMENT ON COLUMN course_recommendations.predicted_success_rate IS 'AI-estimated success probability in the course';
COMMENT ON COLUMN course_recommendations.rationale IS 'JSON object explaining factors contributing to the recommendation';

-- ============================================
-- Table: learning_path_recommendations
-- Personalized learning path recommendations for career goals
-- ============================================
CREATE TABLE IF NOT EXISTS learning_path_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Student Reference
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    
    -- Path Configuration
    recommended_path JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {
    --   "stages": [
    --     {"semester": 1, "courses": ["CS101", "MATH201"], "milestones": ["GPA > 3.0"]},
    --     {"semester": 2, "courses": ["CS201", "MATH301"], "milestones": ["Complete project"]}
    --   ]
    -- }
    
    target_career VARCHAR(200),
    -- e.g., "Software Engineer", "Doctor", "Data Scientist"
    
    estimated_completion_time VARCHAR(50),
    -- e.g., "4 years", "2 semesters"
    
    estimated_completion_months INTEGER,
    -- Numeric estimate for sorting and filtering
    
    -- Gap Analysis
    prerequisites_met JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"course_id": "uuid", "course_code": "CS101", "status": "completed"}]
    
    skill_gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"skill": "programming", "current_level": "beginner", "target_level": "intermediate"}]
    
    -- Path Metrics
    path_difficulty_score DECIMAL(5, 4),
    -- 0 (easy) to 1 (very difficult)
    
    career_alignment_score DECIMAL(5, 4),
    -- How well the path aligns with target career (0 to 1)
    
    -- Status
    is_active BOOLEAN DEFAULT TRUE,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    
    -- Model Reference
    model_id UUID REFERENCES ml_models(id) ON DELETE SET NULL,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(school_id, student_id, target_career, created_at)
);

-- Indexes for learning_path_recommendations
CREATE INDEX idx_learning_path_school_id ON learning_path_recommendations(school_id);
CREATE INDEX idx_learning_path_student_id ON learning_path_recommendations(student_id);
CREATE INDEX idx_learning_path_career ON learning_path_recommendations(target_career);
CREATE INDEX idx_learning_path_active ON learning_path_recommendations(student_id) WHERE is_active = TRUE;
CREATE INDEX idx_learning_path_completion ON learning_path_recommendations(estimated_completion_months);

-- Comments for learning_path_recommendations
COMMENT ON TABLE learning_path_recommendations IS 'Personalized learning path recommendations for achieving career goals';
COMMENT ON COLUMN learning_path_recommendations.recommended_path IS 'JSON structure defining the recommended course sequence and milestones';
COMMENT ON COLUMN learning_path_recommendations.prerequisites_met IS 'List of prerequisites already satisfied by the student';
COMMENT ON COLUMN learning_path_recommendations.skill_gaps IS 'Identified skill gaps with current vs target levels';
COMMENT ON COLUMN learning_path_recommendations.career_alignment_score IS 'Score indicating alignment with target career (0.0000 to 1.0000)';

-- ============================================
-- Table: ai_chatbot_conversations
-- Logs of AI chatbot interactions
-- ============================================
CREATE TABLE IF NOT EXISTS ai_chatbot_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- User Session
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    session_id VARCHAR(100) NOT NULL,
    
    -- Conversation Context
    conversation_context JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {
    --   "previous_topics": ["admission", "fees"],
    --   "user_role": "parent",
    --   "language": "en"
    -- }
    
    -- Interaction
    user_query TEXT NOT NULL,
    ai_response TEXT NOT NULL,
    
    -- NLP Analysis
    intent_detected VARCHAR(100),
    -- e.g., "inquiry_fees", "request_transcript", "complaint"
    
    intent_confidence DECIMAL(5, 4),
    -- Confidence in intent detection
    
    entities_extracted JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"type": "student_name", "value": "John Doe", "position": [10, 18]}]
    
    -- Response Quality
    response_time_ms INTEGER,
    -- Time taken to generate response
    
    satisfaction_rating INTEGER CHECK (satisfaction_rating IS NULL OR (satisfaction_rating >= 1 AND satisfaction_rating <= 5)),
    -- User feedback: 1-5 stars
    
    feedback_text TEXT,
    
    -- Model Reference
    model_version VARCHAR(50),
    -- Version of AI model used
    
    -- Escalation
    escalated_to_human BOOLEAN DEFAULT FALSE,
    escalated_at TIMESTAMPTZ,
    escalation_reason TEXT,
    handled_by UUID REFERENCES users(id) ON DELETE SET NULL,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for ai_chatbot_conversations
CREATE INDEX idx_chatbot_school_id ON ai_chatbot_conversations(school_id);
CREATE INDEX idx_chatbot_user_id ON ai_chatbot_conversations(user_id);
CREATE INDEX idx_chatbot_session_id ON ai_chatbot_conversations(session_id);
CREATE INDEX idx_chatbot_created_at ON ai_chatbot_conversations(created_at);
CREATE INDEX idx_chatbot_intent ON ai_chatbot_conversations(intent_detected);
CREATE INDEX idx_chatbot_escalated ON ai_chatbot_conversations(school_id) WHERE escalated_to_human = TRUE;
CREATE INDEX idx_chatbot_satisfaction ON ai_chatbot_conversations(satisfaction_rating) WHERE satisfaction_rating IS NOT NULL;

-- Comments for ai_chatbot_conversations
COMMENT ON TABLE ai_chatbot_conversations IS 'Logs of AI chatbot interactions including queries, responses, and NLP analysis';
COMMENT ON COLUMN ai_chatbot_conversations.session_id IS 'Session identifier for grouping related conversations';
COMMENT ON COLUMN ai_chatbot_conversations.intent_detected IS 'Classified user intent from NLP analysis';
COMMENT ON COLUMN ai_chatbot_conversations.entities_extracted IS 'Named entities extracted from user query';
COMMENT ON COLUMN ai_chatbot_conversations.satisfaction_rating IS 'User satisfaction rating (1-5 stars)';

-- ============================================
-- Table: sentiment_analysis
-- Sentiment analysis results for various text sources
-- ============================================
CREATE TABLE IF NOT EXISTS sentiment_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES saas_schools(id) ON DELETE CASCADE,
    
    -- Source Information
    source_type VARCHAR(20) NOT NULL CHECK (source_type IN ('feedback', 'complaint', 'survey', 'social', 'chat', 'review')),
    source_id UUID,
    -- Reference to the original record (feedback.id, complaint.id, etc.)
    
    -- Content
    text_content TEXT NOT NULL,
    language_code VARCHAR(10) DEFAULT 'en',
    
    -- Sentiment Scores
    sentiment_score DECIMAL(4, 3) NOT NULL CHECK (sentiment_score >= -1 AND sentiment_score <= 1),
    -- -1.000 (very negative) to 1.000 (very positive)
    
    sentiment_label VARCHAR(10) NOT NULL CHECK (sentiment_label IN ('positive', 'negative', 'neutral', 'mixed')),
    
    sentiment_confidence DECIMAL(5, 4) NOT NULL CHECK (sentiment_confidence >= 0 AND sentiment_confidence <= 1),
    
    -- Detailed Analysis
    emotion_scores JSONB DEFAULT '{}'::jsonb,
    -- Example: {"joy": 0.2, "anger": 0.5, "sadness": 0.1, "fear": 0.2}
    
    key_phrases JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Example: [{"phrase": "excellent teaching", "sentiment": 0.9}, {"phrase": "poor facilities", "sentiment": -0.7}]
    
    -- Entity Sentiment
    entities_with_sentiment JSONB DEFAULT '[]'::jsonb,
    -- Example: [{"entity": "cafeteria", "type": "location", "sentiment": -0.5}]
    
    -- Analysis Metadata
    analyzed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    model_version VARCHAR(50),
    
    -- Urgency Detection
    urgency_score DECIMAL(5, 4),
    -- 0 to 1 indicating urgency of response required
    requires_attention BOOLEAN DEFAULT FALSE,
    
    -- Review Status
    manually_reviewed BOOLEAN DEFAULT FALSE,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    review_notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for sentiment_analysis
CREATE INDEX idx_sentiment_school_id ON sentiment_analysis(school_id);
CREATE INDEX idx_sentiment_source ON sentiment_analysis(source_type, source_id);
CREATE INDEX idx_sentiment_score ON sentiment_analysis(sentiment_score);
CREATE INDEX idx_sentiment_label ON sentiment_analysis(sentiment_label);
CREATE INDEX idx_sentiment_analyzed_at ON sentiment_analysis(analyzed_at);
CREATE INDEX idx_sentiment_requires_attention ON sentiment_analysis(school_id) WHERE requires_attention = TRUE;
CREATE INDEX idx_sentiment_negative ON sentiment_analysis(school_id, sentiment_score) 
    WHERE sentiment_score < -0.5;
CREATE INDEX idx_sentiment_recent ON sentiment_analysis(school_id, analyzed_at DESC);

-- Comments for sentiment_analysis
COMMENT ON TABLE sentiment_analysis IS 'Sentiment analysis results for feedback, complaints, surveys, and other text sources';
COMMENT ON COLUMN sentiment_analysis.sentiment_score IS 'Numeric sentiment score from -1.000 (very negative) to 1.000 (very positive)';
COMMENT ON COLUMN sentiment_analysis.sentiment_label IS 'Categorized sentiment: positive, negative, neutral, or mixed';
COMMENT ON COLUMN sentiment_analysis.key_phrases IS 'Extracted phrases with their individual sentiment scores';
COMMENT ON COLUMN sentiment_analysis.urgency_score IS 'Detected urgency level requiring attention (0 to 1)';
COMMENT ON COLUMN sentiment_analysis.requires_attention IS 'Flag for items requiring human review based on sentiment/urgency';

-- ============================================
-- Triggers for updated_at timestamps
-- ============================================

-- Reuse existing function or create if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for ml_models
CREATE TRIGGER update_ml_models_updated_at
    BEFORE UPDATE ON ml_models
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for student_at_risk_predictions
CREATE TRIGGER update_at_risk_predictions_updated_at
    BEFORE UPDATE ON student_at_risk_predictions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for course_recommendations
CREATE TRIGGER update_course_recommendations_updated_at
    BEFORE UPDATE ON course_recommendations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Triggers for learning_path_recommendations
CREATE TRIGGER update_learning_path_recommendations_updated_at
    BEFORE UPDATE ON learning_path_recommendations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Helper Functions
-- ============================================

-- Function to calculate prediction accuracy for a model
CREATE OR REPLACE FUNCTION calculate_model_accuracy(p_model_id UUID)
RETURNS TABLE(
    total_predictions BIGINT,
    validated_predictions BIGINT,
    correct_predictions BIGINT,
    accuracy_rate DECIMAL(5, 4)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::BIGINT AS total_predictions,
        COUNT(*) FILTER (WHERE actual_value IS NOT NULL)::BIGINT AS validated_predictions,
        COUNT(*) FILTER (WHERE is_correct = TRUE)::BIGINT AS correct_predictions,
        CASE 
            WHEN COUNT(*) FILTER (WHERE actual_value IS NOT NULL) > 0 
            THEN ROUND(COUNT(*) FILTER (WHERE is_correct = TRUE)::DECIMAL / 
                       COUNT(*) FILTER (WHERE actual_value IS NOT NULL), 4)
            ELSE NULL
        END AS accuracy_rate
    FROM ml_predictions
    WHERE model_id = p_model_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_model_accuracy IS 'Calculates prediction accuracy statistics for a given ML model';

-- Function to get at-risk students summary for a school
CREATE OR REPLACE FUNCTION get_at_risk_students_summary(p_school_id UUID)
RETURNS TABLE(
    risk_level VARCHAR(10),
    student_count BIGINT,
    avg_risk_score DECIMAL(5, 4)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sarp.risk_level,
        COUNT(*)::BIGINT AS student_count,
        ROUND(AVG(sarp.risk_score), 4) AS avg_risk_score
    FROM student_at_risk_predictions sarp
    WHERE sarp.school_id = p_school_id
      AND sarp.created_at >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY sarp.risk_level
    ORDER BY 
        CASE sarp.risk_level 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            ELSE 4 
        END;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_at_risk_students_summary IS 'Returns summary of at-risk students grouped by risk level for the last 30 days';

-- Function to get sentiment trends over time
CREATE OR REPLACE FUNCTION get_sentiment_trends(
    p_school_id UUID,
    p_start_date DATE,
    p_end_date DATE,
    p_source_type VARCHAR(20) DEFAULT NULL
)
RETURNS TABLE(
    analysis_date DATE,
    avg_sentiment DECIMAL(4, 3),
    positive_count BIGINT,
    negative_count BIGINT,
    neutral_count BIGINT,
    total_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        DATE(sa.analyzed_at) AS analysis_date,
        ROUND(AVG(sa.sentiment_score), 3) AS avg_sentiment,
        COUNT(*) FILTER (WHERE sa.sentiment_label = 'positive')::BIGINT AS positive_count,
        COUNT(*) FILTER (WHERE sa.sentiment_label = 'negative')::BIGINT AS negative_count,
        COUNT(*) FILTER (WHERE sa.sentiment_label = 'neutral')::BIGINT AS neutral_count,
        COUNT(*)::BIGINT AS total_count
    FROM sentiment_analysis sa
    WHERE sa.school_id = p_school_id
      AND DATE(sa.analyzed_at) BETWEEN p_start_date AND p_end_date
      AND (p_source_type IS NULL OR sa.source_type = p_source_type)
    GROUP BY DATE(sa.analyzed_at)
    ORDER BY analysis_date;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_sentiment_trends IS 'Returns daily sentiment analysis trends for a given date range';

-- Function to mark prediction as validated
CREATE OR REPLACE FUNCTION validate_prediction(
    p_prediction_id UUID,
    p_actual_value TEXT,
    p_is_correct BOOLEAN
)
RETURNS VOID AS $$
BEGIN
    UPDATE ml_predictions 
    SET 
        actual_value = p_actual_value,
        is_correct = p_is_correct,
        validated_at = CURRENT_TIMESTAMP
    WHERE id = p_prediction_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION validate_prediction IS 'Marks an ML prediction with the actual value and correctness';

-- ============================================
-- Views for Common Queries
-- ============================================

-- View: Active ML Models Summary
CREATE OR REPLACE VIEW v_active_ml_models AS
SELECT 
    mm.id,
    mm.school_id,
    mm.model_name,
    mm.model_version,
    mm.model_type,
    mm.algorithm,
    mm.accuracy_score,
    mm.deployed_at,
    mm.created_by,
    (SELECT COUNT(*) FROM ml_predictions WHERE model_id = mm.id) AS total_predictions,
    (SELECT COUNT(*) FROM ml_predictions WHERE model_id = mm.id AND validated_at IS NOT NULL) AS validated_count,
    (SELECT COUNT(*) FROM ml_predictions WHERE model_id = mm.id AND is_correct = TRUE) AS correct_count
FROM ml_models mm
WHERE mm.is_active = TRUE;

COMMENT ON VIEW v_active_ml_models IS 'Summary of active ML models with prediction statistics';

-- View: At-Risk Students Dashboard
CREATE OR REPLACE VIEW v_at_risk_students_dashboard AS
SELECT 
    sarp.id AS prediction_id,
    sarp.school_id,
    sarp.student_id,
    s.first_name || ' ' || s.last_name AS student_name,
    s.admission_number,
    c.name AS class_name,
    sec.name AS section_name,
    sarp.risk_level,
    sarp.risk_score,
    sarp.risk_factors,
    sarp.predicted_dropout_date,
    sarp.recommended_interventions,
    sarp.accuracy_reviewed,
    sarp.created_at AS prediction_date,
    (COALESCE(sarp.predicted_dropout_date, CURRENT_DATE + 365) - CURRENT_DATE) AS days_to_predicted_dropout
FROM student_at_risk_predictions sarp
JOIN students s ON s.id = sarp.student_id
LEFT JOIN classes c ON c.id = s.class_id
LEFT JOIN sections sec ON sec.id = s.section_id
WHERE sarp.risk_level IN ('high', 'critical')
  AND sarp.created_at >= CURRENT_DATE - INTERVAL '30 days';

COMMENT ON VIEW v_at_risk_students_dashboard IS 'Dashboard view of high and critical risk students with details';

-- View: Grade Prediction Accuracy
CREATE OR REPLACE VIEW v_grade_prediction_accuracy AS
SELECT 
    gp.school_id,
    gp.subject_id,
    sub.name AS subject_name,
    gp.prediction_basis,
    COUNT(*) AS total_predictions,
    COUNT(*) FILTER (WHERE gp.actual_grade IS NOT NULL) AS validated_predictions,
    ROUND(AVG(ABS(gp.predicted_grade - gp.actual_grade)) FILTER (WHERE gp.actual_grade IS NOT NULL), 2) AS avg_absolute_error,
    ROUND(AVG(gp.prediction_error) FILTER (WHERE gp.prediction_error IS NOT NULL), 2) AS avg_error,
    ROUND(CORR(gp.predicted_grade, gp.actual_grade)::DECIMAL, 4) AS correlation
FROM grade_predictions gp
LEFT JOIN subjects sub ON sub.id = gp.subject_id
GROUP BY gp.school_id, gp.subject_id, sub.name, gp.prediction_basis;

COMMENT ON VIEW v_grade_prediction_accuracy IS 'Analysis of grade prediction accuracy by subject and prediction basis';

-- View: Chatbot Performance Summary
CREATE OR REPLACE VIEW v_chatbot_performance_summary AS
SELECT 
    ac.school_id,
    DATE(ac.created_at) AS conversation_date,
    COUNT(*) AS total_interactions,
    COUNT(*) FILTER (WHERE ac.escalated_to_human = TRUE) AS escalated_count,
    ROUND(AVG(ac.response_time_ms), 2) AS avg_response_time_ms,
    ROUND(AVG(ac.satisfaction_rating) FILTER (WHERE ac.satisfaction_rating IS NOT NULL), 2) AS avg_satisfaction,
    ROUND(
        COUNT(*) FILTER (WHERE ac.satisfaction_rating >= 4)::DECIMAL / 
        NULLIF(COUNT(*) FILTER (WHERE ac.satisfaction_rating IS NOT NULL), 0), 
        4
    ) AS satisfaction_rate,
    COUNT(DISTINCT ac.intent_detected) AS unique_intents
FROM ai_chatbot_conversations ac
GROUP BY ac.school_id, DATE(ac.created_at);

COMMENT ON VIEW v_chatbot_performance_summary IS 'Daily chatbot performance metrics including response time and satisfaction';

-- View: Sentiment Dashboard
CREATE OR REPLACE VIEW v_sentiment_dashboard AS
SELECT 
    sa.school_id,
    sa.source_type,
    DATE(sa.analyzed_at) AS analysis_date,
    COUNT(*) AS total_items,
    ROUND(AVG(sa.sentiment_score), 3) AS avg_sentiment,
    COUNT(*) FILTER (WHERE sa.sentiment_label = 'positive') AS positive_count,
    COUNT(*) FILTER (WHERE sa.sentiment_label = 'negative') AS negative_count,
    COUNT(*) FILTER (WHERE sa.sentiment_label = 'neutral') AS neutral_count,
    COUNT(*) FILTER (WHERE sa.requires_attention = TRUE) AS requires_attention_count,
    COUNT(*) FILTER (WHERE sa.urgency_score > 0.7) AS high_urgency_count
FROM sentiment_analysis sa
GROUP BY sa.school_id, sa.source_type, DATE(sa.analyzed_at);

COMMENT ON VIEW v_sentiment_dashboard IS 'Daily sentiment analysis summary by source type';

-- ============================================
-- Sample Data for Demo School
-- ============================================
DO $$
DECLARE
    v_school_id UUID;
    v_demo_user_id UUID;
    v_model_id UUID;
    v_student_id UUID;
    v_subject_id UUID;
    v_exam_id UUID;
BEGIN
    -- Get the demo school ID
    SELECT id INTO v_school_id FROM saas_schools WHERE subdomain = 'demo' LIMIT 1;
    
    -- Get a demo user
    SELECT id INTO v_demo_user_id 
    FROM users 
    WHERE role IN ('super_admin', 'admin') 
    LIMIT 1;
    
    -- Get sample student
    SELECT id INTO v_student_id FROM students WHERE school_id = v_school_id LIMIT 1;
    
    -- Get sample subject
    SELECT id INTO v_subject_id FROM subjects WHERE school_id = v_school_id LIMIT 1;
    
    -- Get sample exam
    SELECT id INTO v_exam_id FROM exams WHERE school_id = v_school_id LIMIT 1;
    
    IF v_school_id IS NOT NULL THEN
        -- Insert sample ML model
        INSERT INTO ml_models (
            school_id, model_name, model_version, model_type, description, algorithm,
            feature_columns, hyperparameters, training_data_query, accuracy_score,
            is_active, deployed_at, created_by
        ) VALUES (
            v_school_id,
            'Student Grade Predictor',
            '1.0.0',
            'prediction',
            'Predicts student grades based on attendance, past performance, and assignment scores',
            'xgboost',
            '[
                {"name": "attendance_rate", "type": "numeric", "importance": 0.25},
                {"name": "previous_grade_avg", "type": "numeric", "importance": 0.35},
                {"name": "assignments_completed", "type": "numeric", "importance": 0.20},
                {"name": "participation_score", "type": "numeric", "importance": 0.20}
            ]'::jsonb,
            '{"n_estimators": 100, "max_depth": 6, "learning_rate": 0.1, "subsample": 0.8}'::jsonb,
            'SELECT student_id, attendance_rate, AVG(grade) as previous_grade_avg, assignments_completed, participation_score FROM student_performance_metrics WHERE academic_year_id = :year_id',
            0.8765,
            TRUE,
            CURRENT_TIMESTAMP - INTERVAL '30 days',
            v_demo_user_id
        ) ON CONFLICT DO NOTHING
        RETURNING id INTO v_model_id;
        
        -- Insert sample dropout risk model
        INSERT INTO ml_models (
            school_id, model_name, model_version, model_type, description, algorithm,
            feature_columns, hyperparameters, accuracy_score,
            is_active, deployed_at, created_by
        ) VALUES (
            v_school_id,
            'Dropout Risk Classifier',
            '1.2.0',
            'classification',
            'Classifies students into risk categories for dropout prediction',
            'random_forest',
            '[
                {"name": "attendance_rate", "type": "numeric", "importance": 0.30},
                {"name": "failed_subjects_count", "type": "numeric", "importance": 0.25},
                {"name": "family_income_level", "type": "categorical", "importance": 0.20},
                {"name": "distance_from_school", "type": "numeric", "importance": 0.15},
                {"name": "extracurricular_participation", "type": "numeric", "importance": 0.10}
            ]'::jsonb,
            '{"n_estimators": 200, "max_depth": 10, "min_samples_split": 5}'::jsonb,
            0.9234,
            TRUE,
            CURRENT_TIMESTAMP - INTERVAL '60 days',
            v_demo_user_id
        ) ON CONFLICT DO NOTHING;
        
        -- Insert sample at-risk prediction if we have a student
        IF v_student_id IS NOT NULL THEN
            INSERT INTO student_at_risk_predictions (
                school_id, student_id, risk_level, risk_score, risk_factors,
                predicted_dropout_date, recommended_interventions, accuracy_reviewed
            ) VALUES (
                v_school_id,
                v_student_id,
                'medium',
                0.65,
                '[
                    {"factor": "declining_attendance", "weight": 0.40, "description": "Attendance dropped from 95% to 72% over last 3 months"},
                    {"factor": "poor_assignment_completion", "weight": 0.35, "description": "Only 60% of assignments submitted on time"}
                ]'::jsonb,
                CURRENT_DATE + INTERVAL '90 days',
                '[
                    {"type": "counseling", "priority": "high", "description": "Schedule meeting with school counselor"},
                    {"type": "parent_meeting", "priority": "high", "description": "Arrange parent-teacher conference"},
                    {"type": "academic_support", "priority": "medium", "description": "Enroll in after-school tutoring program"}
                ]'::jsonb,
                FALSE
            ) ON CONFLICT DO NOTHING;
        END IF;
        
        -- Insert sample grade prediction
        IF v_student_id IS NOT NULL AND v_subject_id IS NOT NULL THEN
            INSERT INTO grade_predictions (
                school_id, student_id, subject_id, exam_id, predicted_grade,
                predicted_letter_grade, confidence_low, confidence_high,
                influencing_factors, prediction_basis
            ) VALUES (
                v_school_id,
                v_student_id,
                v_subject_id,
                v_exam_id,
                82.5,
                'B+',
                78.0,
                87.0,
                '[
                    {"factor": "historical_avg", "impact": 0.45, "value": 80.2},
                    {"factor": "attendance", "impact": 0.25, "value": 0.88},
                    {"factor": "assignment_scores", "impact": 0.30, "value": 85.0}
                ]'::jsonb,
                'mixed'
            ) ON CONFLICT DO NOTHING;
        END IF;
        
        -- Insert sample sentiment analysis
        INSERT INTO sentiment_analysis (
            school_id, source_type, source_id, text_content, sentiment_score,
            sentiment_label, sentiment_confidence, key_phrases, requires_attention
        ) VALUES (
            v_school_id,
            'feedback',
            NULL,
            'The teaching quality has improved significantly this semester. However, the cafeteria food quality needs attention.',
            0.25,
            'mixed',
            0.89,
            '[
                {"phrase": "teaching quality", "sentiment": 0.85},
                {"phrase": "improved significantly", "sentiment": 0.90},
                {"phrase": "cafeteria food quality", "sentiment": -0.45},
                {"phrase": "needs attention", "sentiment": -0.30}
            ]'::jsonb,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        INSERT INTO sentiment_analysis (
            school_id, source_type, source_id, text_content, sentiment_score,
            sentiment_label, sentiment_confidence, key_phrases, requires_attention
        ) VALUES (
            v_school_id,
            'complaint',
            NULL,
            'Very disappointed with the exam scheduling. There is not enough time between exams for proper preparation.',
            -0.65,
            'negative',
            0.92,
            '[
                {"phrase": "very disappointed", "sentiment": -0.85},
                {"phrase": "exam scheduling", "sentiment": -0.60},
                {"phrase": "not enough time", "sentiment": -0.70}
            ]'::jsonb,
            TRUE
        ) ON CONFLICT DO NOTHING;
        
        -- Insert sample chatbot conversation
        INSERT INTO ai_chatbot_conversations (
            school_id, user_id, session_id, conversation_context,
            user_query, ai_response, intent_detected, intent_confidence,
            entities_extracted, response_time_ms, satisfaction_rating, model_version
        ) VALUES (
            v_school_id,
            v_demo_user_id,
            'demo-session-001',
            '{"previous_topics": ["admission"], "user_role": "parent", "language": "en"}'::jsonb,
            'What are the school fees for Class 5?',
            'The annual tuition fee for Class 5 is Rs. 50,000. This can be paid in quarterly installments of Rs. 12,500. Additional charges include: Admission Fee (one-time): Rs. 10,000, Annual Fund: Rs. 5,000, and Examination Fee: Rs. 2,000 per exam.',
            'inquiry_fees',
            0.95,
            '[
                {"type": "fee_type", "value": "tuition", "position": [16, 23]},
                {"type": "class_level", "value": "Class 5", "position": [24, 31]}
            ]'::jsonb,
            850,
            5,
            'gpt-4-001'
        ) ON CONFLICT DO NOTHING;
        
        -- Insert sample course recommendation
        IF v_student_id IS NOT NULL THEN
            INSERT INTO course_recommendations (
                school_id, student_id, recommended_course_id, recommendation_reason,
                relevance_score, predicted_success_rate, rationale
            ) SELECT 
                v_school_id,
                v_student_id,
                s.id,
                'academic_strength',
                0.85,
                0.90,
                '{"career_alignment": 0.80, "prerequisites_met": ["CS101"], "peer_enrollment_rate": 0.75}'::jsonb
            FROM subjects s
            WHERE s.school_id = v_school_id
            LIMIT 1
            ON CONFLICT DO NOTHING;
        END IF;
    END IF;
END $$;

-- ============================================
-- Grant Permissions
-- ============================================
-- Note: Adjust according to your application's database user setup
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
