package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/sis/backend/internal/utils"
	"gorm.io/gorm"
)

// CheckDuplicateRequest represents a request to check for potential duplicates
type CheckDuplicateRequest struct {
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Email     string `json:"email"`
	Phone     string `json:"phone"`
}

// CheckDuplicateResponse represents the response for duplicate check
type CheckDuplicateResponse struct {
	IsDuplicate bool                    `json:"is_duplicate"`
	Confidence  float64                 `json:"confidence"`
	Matches     []models.DuplicateMatch `json:"matches"`
}

// CheckDuplicate checks if a lead would be a duplicate based on provided information
// POST /api/v1/leads/check-duplicate
func CheckDuplicate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}
		schoolUUID, _ := uuid.Parse(schoolID)

		var req CheckDuplicateRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Validate that at least one identifying field is provided
		if req.Email == "" && req.Phone == "" && req.FirstName == "" && req.LastName == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "At least one of email, phone, first_name, or last_name is required"})
			return
		}

		// Build the duplicate check request
		checkReq := models.DuplicateCheckRequest{
			FirstName: req.FirstName,
			LastName:  req.LastName,
			Email:     req.Email,
			Phone:     req.Phone,
			SchoolID:  schoolUUID,
		}

		// Perform the duplicate check
		result := performDuplicateCheck(db, checkReq, models.DefaultDuplicateDetectionConfig())

		c.JSON(http.StatusOK, CheckDuplicateResponse{
			IsDuplicate: result.IsDuplicate,
			Confidence:  result.Confidence,
			Matches:     result.Matches,
		})
	}
}

// GetPotentialDuplicates finds potential duplicates for a specific lead
// GET /api/v1/leads/:id/duplicates
func GetPotentialDuplicates(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")
		schoolID := c.GetString("school_id")

		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}
		schoolUUID, _ := uuid.Parse(schoolID)
		leadUUID, err := uuid.Parse(leadID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid lead ID"})
			return
		}

		// Fetch the lead
		var lead models.Lead
		if err := db.Where("id = ? AND school_id = ? AND deleted_at IS NULL", leadUUID, schoolUUID).First(&lead).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch lead"})
			return
		}

		// Build check request excluding the current lead
		checkReq := models.DuplicateCheckRequest{
			FirstName: lead.FirstName,
			LastName:  lead.LastName,
			Email:     lead.Email,
			Phone:     lead.Phone,
			SchoolID:  schoolUUID,
			ExcludeID: &leadUUID,
		}

		// Use a lower threshold to find more potential duplicates
		config := models.DefaultDuplicateDetectionConfig()
		config.ConfidenceThreshold = 0.60 // Lower threshold for exploration

		result := performDuplicateCheck(db, checkReq, config)

		c.JSON(http.StatusOK, gin.H{
			"lead_id":    lead.ID,
			"confidence": result.Confidence,
			"matches":    result.Matches,
			"total":      len(result.Matches),
		})
	}
}

// MergeLeads merges two duplicate leads into one
// POST /api/v1/leads/merge
func MergeLeads(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		userID := c.GetString("user_id")

		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}
		schoolUUID, _ := uuid.Parse(schoolID)
		userUUID, _ := uuid.Parse(userID)

		var req models.MergeLeadsRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Fetch both leads
		var primaryLead, secondaryLead models.Lead

		if err := db.Where("id = ? AND school_id = ? AND deleted_at IS NULL", req.PrimaryLeadID, schoolUUID).First(&primaryLead).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Primary lead not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch primary lead"})
			return
		}

		if err := db.Where("id = ? AND school_id = ? AND deleted_at IS NULL", req.SecondaryLeadID, schoolUUID).First(&secondaryLead).Error; err != nil {
			if err == gorm.ErrRecordNotFound {
				c.JSON(http.StatusNotFound, gin.H{"error": "Secondary lead not found"})
				return
			}
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch secondary lead"})
			return
		}

		// Perform the merge in a transaction
		result, err := performMerge(db, &primaryLead, &secondaryLead, req.FieldPreference, userUUID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to merge leads: " + err.Error()})
			return
		}

		c.JSON(http.StatusOK, result)
	}
}

// performDuplicateCheck performs the actual duplicate detection logic
func performDuplicateCheck(db *gorm.DB, req models.DuplicateCheckRequest, config models.DuplicateDetectionConfig) models.DuplicateCheckResult {
	result := models.DuplicateCheckResult{
		IsDuplicate:   false,
		Confidence:    0.0,
		Matches:       []models.DuplicateMatch{},
		ThresholdUsed: config.ConfidenceThreshold,
	}

	// Fetch all leads from the same school
	var leads []models.Lead
	query := db.Where("school_id = ? AND deleted_at IS NULL", req.SchoolID)

	// Exclude specific ID if provided
	if req.ExcludeID != nil {
		query = query.Where("id != ?", *req.ExcludeID)
	}

	if err := query.Find(&leads).Error; err != nil {
		return result
	}

	result.TotalChecked = len(leads)

	// Normalize input values
	normalizedInputEmail := utils.NormalizeEmail(req.Email)
	normalizedInputPhone := utils.NormalizePhone(req.Phone)
	normalizedInputFirstName := utils.NormalizeName(req.FirstName)
	normalizedInputLastName := utils.NormalizeName(req.LastName)

	// Check each lead for potential duplicates
	for _, lead := range leads {
		match := checkLeadForMatch(lead, normalizedInputEmail, normalizedInputPhone,
			normalizedInputFirstName, normalizedInputLastName, config)

		if match != nil {
			result.Matches = append(result.Matches, *match)

			if match.ConfidenceScore > result.Confidence {
				result.Confidence = match.ConfidenceScore
			}

			if match.ConfidenceScore >= config.ConfidenceThreshold {
				result.IsDuplicate = true
			}
		}
	}

	// Sort matches by confidence score (highest first)
	// Simple bubble sort for now, could be optimized
	for i := 0; i < len(result.Matches)-1; i++ {
		for j := i + 1; j < len(result.Matches); j++ {
			if result.Matches[j].ConfidenceScore > result.Matches[i].ConfidenceScore {
				result.Matches[i], result.Matches[j] = result.Matches[j], result.Matches[i]
			}
		}
	}

	// Limit results
	if len(result.Matches) > config.MaxResults {
		result.Matches = result.Matches[:config.MaxResults]
	}

	return result
}

// checkLeadForMatch checks if a single lead matches the input criteria
func checkLeadForMatch(lead models.Lead, inputEmail, inputPhone, inputFirstName, inputLastName string,
	config models.DuplicateDetectionConfig) *models.DuplicateMatch {

	// Normalize lead values
	leadEmail := utils.NormalizeEmail(lead.Email)
	leadPhone := utils.NormalizePhone(lead.Phone)
	leadFirstName := utils.NormalizeName(lead.FirstName)
	leadLastName := utils.NormalizeName(lead.LastName)

	// Initialize scores
	scores := models.FieldScores{}
	matchedFields := []string{}
	matchReasons := []models.MatchReason{}

	// Check for exact matches first
	if inputEmail != "" && leadEmail != "" && inputEmail == leadEmail {
		scores.Email = 1.0
		matchedFields = append(matchedFields, string(models.MatchedFieldEmail))
		matchReasons = append(matchReasons, models.MatchReasonExactEmail)
	}

	if inputPhone != "" && leadPhone != "" && inputPhone == leadPhone {
		scores.Phone = 1.0
		matchedFields = append(matchedFields, string(models.MatchedFieldPhone))
		matchReasons = append(matchReasons, models.MatchReasonExactPhone)
	}

	// Check for fuzzy matches
	if scores.Email == 0 && inputEmail != "" && leadEmail != "" {
		emailSim := utils.EmailSimilarity(inputEmail, leadEmail)
		if emailSim >= config.EmailThreshold {
			scores.Email = emailSim
			matchedFields = append(matchedFields, string(models.MatchedFieldEmail))
			if emailSim < 1.0 {
				matchReasons = append(matchReasons, models.MatchReasonFuzzyEmail)
			}
		}
	}

	if scores.Phone == 0 && inputPhone != "" && leadPhone != "" {
		phoneSim := utils.PhoneSimilarity(inputPhone, leadPhone)
		if phoneSim >= config.PhoneThreshold {
			scores.Phone = phoneSim
			matchedFields = append(matchedFields, string(models.MatchedFieldPhone))
			if phoneSim < 1.0 {
				matchReasons = append(matchReasons, models.MatchReasonFuzzyPhone)
			}
		}
	}

	// Check name similarity
	nameSim := 0.0
	if inputFirstName != "" && leadFirstName != "" {
		firstNameSim := utils.NameSimilarity(inputFirstName, leadFirstName)
		scores.FirstName = firstNameSim
		if firstNameSim >= config.NameThreshold {
			matchedFields = append(matchedFields, string(models.MatchedFieldFirstName))
		}
	}

	if inputLastName != "" && leadLastName != "" {
		lastNameSim := utils.NameSimilarity(inputLastName, leadLastName)
		scores.LastName = lastNameSim
		if lastNameSim >= config.NameThreshold {
			matchedFields = append(matchedFields, string(models.MatchedFieldLastName))
		}
	}

	// Calculate combined name similarity
	if scores.FirstName > 0 || scores.LastName > 0 {
		nameSim = (scores.FirstName + scores.LastName) / 2.0
		scores.FullName = nameSim
		if nameSim >= config.NameThreshold && len(matchReasons) == 0 {
			matchReasons = append(matchReasons, models.MatchReasonFuzzyName)
			matchedFields = append(matchedFields, string(models.MatchedFieldFullName))
		}
	}

	// If no significant matches found, return nil
	if len(matchedFields) == 0 {
		return nil
	}

	// Calculate overall confidence score using weights
	confidence := calculateConfidence(scores, config)

	// Determine primary match reason
	var primaryReason models.MatchReason
	if len(matchReasons) > 1 {
		primaryReason = models.MatchReasonMultiple
	} else if len(matchReasons) == 1 {
		primaryReason = matchReasons[0]
	} else {
		primaryReason = models.MatchReasonFuzzyName
	}

	return &models.DuplicateMatch{
		LeadID:          lead.ID,
		FirstName:       lead.FirstName,
		LastName:        lead.LastName,
		Email:           lead.Email,
		Phone:           lead.Phone,
		ConfidenceScore: confidence,
		MatchReason:     primaryReason,
		MatchedFields:   matchedFields,
		FieldScores:     scores,
	}
}

// calculateConfidence calculates the overall confidence score based on individual field scores
func calculateConfidence(scores models.FieldScores, config models.DuplicateDetectionConfig) float64 {
	totalWeight := 0.0
	weightedSum := 0.0

	if scores.Email > 0 {
		weightedSum += scores.Email * config.EmailWeight
		totalWeight += config.EmailWeight
	}

	if scores.Phone > 0 {
		weightedSum += scores.Phone * config.PhoneWeight
		totalWeight += config.PhoneWeight
	}

	if scores.FullName > 0 {
		weightedSum += scores.FullName * config.NameWeight
		totalWeight += config.NameWeight
	}

	if totalWeight == 0 {
		return 0.0
	}

	// Boost confidence if multiple fields match
	matchCount := 0
	if scores.Email >= config.EmailThreshold {
		matchCount++
	}
	if scores.Phone >= config.PhoneThreshold {
		matchCount++
	}
	if scores.FullName >= config.NameThreshold {
		matchCount++
	}

	baseConfidence := weightedSum / totalWeight

	// Boost for multiple matching fields (up to 10% boost)
	boost := float64(matchCount-1) * 0.05
	if boost > 0.1 {
		boost = 0.1
	}

	confidence := baseConfidence + boost
	if confidence > 1.0 {
		confidence = 1.0
	}

	return confidence
}

// performMerge performs the actual merge of two leads
func performMerge(db *gorm.DB, primary, secondary *models.Lead,
	fieldPreference map[string]string, userID uuid.UUID) (*models.MergeLeadsResult, error) {

	result := &models.MergeLeadsResult{
		MergedLeadID:    primary.ID,
		DeletedLeadID:   secondary.ID,
		FieldsMerged:    []string{},
		FieldsPreserved: []string{},
	}

	err := db.Transaction(func(tx *gorm.DB) error {
		updates := make(map[string]interface{})

		// Define fields to potentially merge
		fields := map[string]struct {
			primary   interface{}
			secondary interface{}
			current   interface{}
		}{
			"email":              {primary.Email, secondary.Email, primary.Email},
			"phone":              {primary.Phone, secondary.Phone, primary.Phone},
			"address":            {primary.Address, secondary.Address, primary.Address},
			"student_first_name": {primary.StudentFirstName, secondary.StudentFirstName, primary.StudentFirstName},
			"student_last_name":  {primary.StudentLastName, secondary.StudentLastName, primary.StudentLastName},
			"student_dob":        {primary.StudentDOB, secondary.StudentDOB, primary.StudentDOB},
			"grade_applying":     {primary.GradeApplying, secondary.GradeApplying, primary.GradeApplying},
			"academic_year":      {primary.AcademicYear, secondary.AcademicYear, primary.AcademicYear},
		}

		for fieldName, values := range fields {
			preference, hasPreference := fieldPreference[fieldName]

			// Determine which value to use
			var useValue interface{}

			if hasPreference {
				if preference == "secondary" {
					useValue = values.secondary
					result.FieldsMerged = append(result.FieldsMerged, fieldName)
				} else {
					useValue = values.primary
					result.FieldsPreserved = append(result.FieldsPreserved, fieldName)
				}
			} else {
				// Default: use primary if it has a value, otherwise use secondary
				switch v := values.primary.(type) {
				case string:
					if v != "" {
						useValue = values.primary
						result.FieldsPreserved = append(result.FieldsPreserved, fieldName)
					} else {
						useValue = values.secondary
						result.FieldsMerged = append(result.FieldsMerged, fieldName)
					}
				case *string:
					if v != nil && *v != "" {
						useValue = values.primary
						result.FieldsPreserved = append(result.FieldsPreserved, fieldName)
					} else {
						useValue = values.secondary
						result.FieldsMerged = append(result.FieldsMerged, fieldName)
					}
				default:
					useValue = values.primary
					result.FieldsPreserved = append(result.FieldsPreserved, fieldName)
				}
			}

			updates[fieldName] = useValue
		}

		// Update the primary lead
		if err := tx.Model(primary).Updates(updates).Error; err != nil {
			return err
		}

		// Soft delete the secondary lead
		if err := tx.Model(secondary).Updates(map[string]interface{}{
			"deleted_at": gorm.Expr("NOW()"),
			"deleted_by": userID,
		}).Error; err != nil {
			return err
		}

		// TODO: Merge related records (applications, notes, etc.)
		// This would involve updating foreign keys in related tables

		return nil
	})

	if err != nil {
		return nil, err
	}

	return result, nil
}
