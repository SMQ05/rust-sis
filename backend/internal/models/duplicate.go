package models

import (
	"github.com/google/uuid"
)

// MatchReason represents the type of match found during duplicate detection
type MatchReason string

const (
	MatchReasonExactEmail MatchReason = "exact_email"
	MatchReasonExactPhone MatchReason = "exact_phone"
	MatchReasonFuzzyName  MatchReason = "fuzzy_name"
	MatchReasonFuzzyEmail MatchReason = "fuzzy_email"
	MatchReasonFuzzyPhone MatchReason = "fuzzy_phone"
	MatchReasonMultiple   MatchReason = "multiple_fields"
)

// MatchedField represents a specific field that matched during duplicate detection
type MatchedField string

const (
	MatchedFieldFirstName MatchedField = "first_name"
	MatchedFieldLastName  MatchedField = "last_name"
	MatchedFieldEmail     MatchedField = "email"
	MatchedFieldPhone     MatchedField = "phone"
	MatchedFieldFullName  MatchedField = "full_name"
)

// DuplicateMatch represents a single potential duplicate match found
type DuplicateMatch struct {
	LeadID          uuid.UUID   `json:"lead_id"`
	FirstName       string      `json:"first_name"`
	LastName        string      `json:"last_name"`
	Email           string      `json:"email"`
	Phone           string      `json:"phone"`
	ConfidenceScore float64     `json:"confidence_score"` // 0.0 to 1.0
	MatchReason     MatchReason `json:"match_reason"`
	MatchedFields   []string    `json:"matched_fields"` // Which fields matched
	FieldScores     FieldScores `json:"field_scores"`   // Individual field similarity scores
}

// FieldScores contains individual similarity scores for each field
type FieldScores struct {
	FirstName float64 `json:"first_name,omitempty"`
	LastName  float64 `json:"last_name,omitempty"`
	Email     float64 `json:"email,omitempty"`
	Phone     float64 `json:"phone,omitempty"`
	FullName  float64 `json:"full_name,omitempty"`
}

// DuplicateCheckResult represents the result of a duplicate check operation
type DuplicateCheckResult struct {
	IsDuplicate   bool             `json:"is_duplicate"`   // True if any match exceeds threshold
	Confidence    float64          `json:"confidence"`     // Highest confidence score found
	Matches       []DuplicateMatch `json:"matches"`        // All potential matches
	TotalChecked  int              `json:"total_checked"`  // Number of leads checked
	ThresholdUsed float64          `json:"threshold_used"` // The threshold used for is_duplicate
}

// DuplicateCheckRequest represents a request to check for duplicates
type DuplicateCheckRequest struct {
	FirstName string     `json:"first_name"`
	LastName  string     `json:"last_name"`
	Email     string     `json:"email"`
	Phone     string     `json:"phone"`
	SchoolID  uuid.UUID  `json:"school_id"`
	ExcludeID *uuid.UUID `json:"exclude_id,omitempty"` // Optional: exclude a specific lead ID
}

// MergeLeadsRequest represents a request to merge duplicate leads
type MergeLeadsRequest struct {
	PrimaryLeadID   uuid.UUID         `json:"primary_lead_id" binding:"required"`
	SecondaryLeadID uuid.UUID         `json:"secondary_lead_id" binding:"required"`
	FieldPreference map[string]string `json:"field_preference,omitempty"` // Which lead to take values from for specific fields
}

// MergeLeadsResult represents the result of a merge operation
type MergeLeadsResult struct {
	MergedLeadID    uuid.UUID `json:"merged_lead_id"`
	DeletedLeadID   uuid.UUID `json:"deleted_lead_id"`
	FieldsMerged    []string  `json:"fields_merged"`
	FieldsPreserved []string  `json:"fields_preserved"`
}

// DuplicateDetectionConfig holds configuration for duplicate detection
type DuplicateDetectionConfig struct {
	// Threshold above which a match is considered a duplicate (0.0 - 1.0)
	ConfidenceThreshold float64

	// Individual field thresholds
	NameThreshold  float64
	EmailThreshold float64
	PhoneThreshold float64

	// Weights for calculating overall confidence
	NameWeight  float64
	EmailWeight float64
	PhoneWeight float64

	// Maximum number of potential duplicates to return
	MaxResults int
}

// DefaultDuplicateDetectionConfig returns the default configuration
func DefaultDuplicateDetectionConfig() DuplicateDetectionConfig {
	return DuplicateDetectionConfig{
		ConfidenceThreshold: 0.75, // 75% confidence required for auto-flagging as duplicate
		NameThreshold:       0.70,
		EmailThreshold:      0.85,
		PhoneThreshold:      0.90,
		NameWeight:          0.40,
		EmailWeight:         0.35,
		PhoneWeight:         0.25,
		MaxResults:          10,
	}
}

// FuzzyDuplicateInfo extends DuplicateInfo with fuzzy matching details
// Used in import results
type FuzzyDuplicateInfo struct {
	Row             int      `json:"row"`
	Email           string   `json:"email"`
	Phone           string   `json:"phone"`
	FirstName       string   `json:"first_name"`
	LastName        string   `json:"last_name"`
	ExistingID      string   `json:"existing_id"`
	ConfidenceScore float64  `json:"confidence_score"`
	MatchReason     string   `json:"match_reason"`
	MatchedFields   []string `json:"matched_fields"`
}
