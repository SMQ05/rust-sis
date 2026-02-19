package handlers

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"io"
	"math"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/sis/backend/internal/models"
	"github.com/sis/backend/internal/utils"
	"github.com/sis/backend/internal/websocket"
	"github.com/xuri/excelize/v2"
	"gorm.io/gorm"
)

// LeadDTO for API responses
type LeadDTO struct {
	ID               uuid.UUID         `json:"id"`
	SchoolID         uuid.UUID         `json:"school_id"`
	Status           models.LeadStatus `json:"status"`
	Source           models.LeadSource `json:"source"`
	FirstName        string            `json:"first_name"`
	LastName         string            `json:"last_name"`
	Email            string            `json:"email"`
	Phone            string            `json:"phone"`
	StudentFirstName string            `json:"student_first_name"`
	StudentLastName  string            `json:"student_last_name"`
	GradeApplying    string            `json:"grade_applying"`
	AcademicYear     string            `json:"academic_year"`
	AssignedToID     *uuid.UUID        `json:"assigned_to_id,omitempty"`
	LastContactAt    *time.Time        `json:"last_contact_at,omitempty"`
	NextFollowUpAt   *time.Time        `json:"next_follow_up_at,omitempty"`
	Notes            interface{}       `json:"notes"`
	CreatedAt        time.Time         `json:"created_at"`
	UpdatedAt        time.Time         `json:"updated_at"`
}

// CreateLeadRequest for creating a new lead
type CreateLeadRequest struct {
	FirstName        string            `json:"first_name" binding:"required"`
	LastName         string            `json:"last_name" binding:"required"`
	Email            string            `json:"email"`
	Phone            string            `json:"phone"`
	Address          *string           `json:"address"`
	StudentFirstName string            `json:"student_first_name"`
	StudentLastName  string            `json:"student_last_name"`
	StudentDOB       *string           `json:"student_dob"`
	GradeApplying    string            `json:"grade_applying"`
	AcademicYear     string            `json:"academic_year"`
	Source           models.LeadSource `json:"source"`
	AssignedToID     *uuid.UUID        `json:"assigned_to_id"`
	NextFollowUpAt   *time.Time        `json:"next_follow_up_at"`
}

// UpdateLeadRequest for updating a lead
type UpdateLeadRequest struct {
	FirstName        *string            `json:"first_name"`
	LastName         *string            `json:"last_name"`
	Email            *string            `json:"email"`
	Phone            *string            `json:"phone"`
	Address          *string            `json:"address"`
	StudentFirstName *string            `json:"student_first_name"`
	StudentLastName  *string            `json:"student_last_name"`
	StudentDOB       *string            `json:"student_dob"`
	GradeApplying    *string            `json:"grade_applying"`
	AcademicYear     *string            `json:"academic_year"`
	Source           *models.LeadSource `json:"source"`
	Status           *models.LeadStatus `json:"status"`
	AssignedToID     *uuid.UUID         `json:"assigned_to_id"`
	NextFollowUpAt   *time.Time         `json:"next_follow_up_at"`
}

// UpdateLeadStatusRequest for changing lead status (Kanban drag)
type UpdateLeadStatusRequest struct {
	Status models.LeadStatus `json:"status" binding:"required"`
}

// GetLeads returns all leads for the current school
func GetLeads(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		tenantID := c.GetString("tenant_id")

		var leads []models.Lead
		query := db.Where("deleted_at IS NULL")

		// Filter by school if user has school_id, otherwise by tenant
		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		} else {
			// Get all schools for this tenant and filter
			var schoolIDs []uuid.UUID
			db.Model(&models.School{}).Where("tenant_id = ? AND deleted_at IS NULL", tenantID).Pluck("id", &schoolIDs)
			query = query.Where("school_id IN ?", schoolIDs)
		}

		// Optional status filter
		if status := c.Query("status"); status != "" {
			query = query.Where("status = ?", status)
		}

		if err := query.Order("created_at DESC").Find(&leads).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch leads"})
			return
		}

		c.JSON(http.StatusOK, leads)
	}
}

// GetLead returns a single lead by ID
func GetLead(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")

		var lead models.Lead
		if err := db.Where("id = ? AND deleted_at IS NULL", leadID).
			Preload("AssignedTo").
			Preload("Application").
			First(&lead).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}

		c.JSON(http.StatusOK, lead)
	}
}

// CreateLead creates a new lead
func CreateLead(db *gorm.DB, hub *websocket.Hub) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req CreateLeadRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}

		schoolUUID, _ := uuid.Parse(schoolID)
		userID, _ := uuid.Parse(c.GetString("user_id"))

		lead := models.Lead{
			SchoolID:         schoolUUID,
			Status:           models.LeadStatusNew,
			Source:           req.Source,
			FirstName:        req.FirstName,
			LastName:         req.LastName,
			Email:            req.Email,
			Phone:            req.Phone,
			Address:          req.Address,
			StudentFirstName: req.StudentFirstName,
			StudentLastName:  req.StudentLastName,
			StudentDOB:       req.StudentDOB,
			GradeApplying:    req.GradeApplying,
			AcademicYear:     req.AcademicYear,
			AssignedToID:     req.AssignedToID,
			NextFollowUpAt:   req.NextFollowUpAt,
		}

		if err := db.Create(&lead).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create lead"})
			return
		}

		// Broadcast to WebSocket clients
		if hub != nil {
			payload := websocket.LeadCreatePayload{
				Lead:   lead,
				UserID: userID,
			}
			hub.BroadcastLeadCreated(schoolUUID, userID, payload)
		}

		c.JSON(http.StatusCreated, lead)
	}
}

// UpdateLead updates an existing lead
func UpdateLead(db *gorm.DB, hub *websocket.Hub) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")

		var lead models.Lead
		if err := db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}

		var req UpdateLeadRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		// Track changed fields
		changedFields := []string{}

		// Update fields if provided
		updates := make(map[string]interface{})
		if req.FirstName != nil {
			updates["first_name"] = *req.FirstName
			changedFields = append(changedFields, "first_name")
		}
		if req.LastName != nil {
			updates["last_name"] = *req.LastName
			changedFields = append(changedFields, "last_name")
		}
		if req.Email != nil {
			updates["email"] = *req.Email
			changedFields = append(changedFields, "email")
		}
		if req.Phone != nil {
			updates["phone"] = *req.Phone
			changedFields = append(changedFields, "phone")
		}
		if req.Address != nil {
			updates["address"] = *req.Address
			changedFields = append(changedFields, "address")
		}
		if req.StudentFirstName != nil {
			updates["student_first_name"] = *req.StudentFirstName
			changedFields = append(changedFields, "student_first_name")
		}
		if req.StudentLastName != nil {
			updates["student_last_name"] = *req.StudentLastName
			changedFields = append(changedFields, "student_last_name")
		}
		if req.StudentDOB != nil {
			updates["student_dob"] = *req.StudentDOB
			changedFields = append(changedFields, "student_dob")
		}
		if req.GradeApplying != nil {
			updates["grade_applying"] = *req.GradeApplying
			changedFields = append(changedFields, "grade_applying")
		}
		if req.AcademicYear != nil {
			updates["academic_year"] = *req.AcademicYear
			changedFields = append(changedFields, "academic_year")
		}
		if req.Source != nil {
			updates["source"] = *req.Source
			changedFields = append(changedFields, "source")
		}
		if req.Status != nil {
			updates["status"] = *req.Status
			changedFields = append(changedFields, "status")
		}
		if req.AssignedToID != nil {
			updates["assigned_to_id"] = *req.AssignedToID
			changedFields = append(changedFields, "assigned_to_id")
		}
		if req.NextFollowUpAt != nil {
			updates["next_follow_up_at"] = *req.NextFollowUpAt
			changedFields = append(changedFields, "next_follow_up_at")
		}

		if err := db.Model(&lead).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update lead"})
			return
		}

		db.First(&lead, "id = ?", leadID)

		// Broadcast to WebSocket clients
		if hub != nil {
			userID, _ := uuid.Parse(c.GetString("user_id"))
			payload := websocket.LeadUpdatePayload{
				Lead:          lead,
				UserID:        userID,
				ChangedFields: changedFields,
			}
			hub.BroadcastLeadUpdated(lead.SchoolID, userID, payload)
		}

		c.JSON(http.StatusOK, lead)
	}
}

// UpdateLeadStatus updates only the status (for Kanban drag-and-drop)
func UpdateLeadStatus(db *gorm.DB, hub *websocket.Hub) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")

		var lead models.Lead
		if err := db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}

		var req UpdateLeadStatusRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		oldStatus := lead.Status

		// Track contact if moving from "new" to "contacted"
		updates := map[string]interface{}{
			"status": req.Status,
		}
		if req.Status == models.LeadStatusContacted && lead.LastContactAt == nil {
			now := time.Now()
			updates["last_contact_at"] = now
		}

		if err := db.Model(&lead).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update status"})
			return
		}

		db.First(&lead, "id = ?", leadID)

		// Broadcast to WebSocket clients
		if hub != nil && oldStatus != req.Status {
			userID, _ := uuid.Parse(c.GetString("user_id"))
			userName := c.GetString("email")
			payload := websocket.LeadMovePayload{
				LeadID:    lead.ID,
				OldStatus: oldStatus,
				NewStatus: req.Status,
				UserID:    userID,
				UserName:  userName,
				Lead:      &lead,
			}
			hub.BroadcastLeadMoved(lead.SchoolID, userID, payload)
		}

		c.JSON(http.StatusOK, lead)
	}
}

// DeleteLead soft-deletes a lead
func DeleteLead(db *gorm.DB, hub *websocket.Hub) gin.HandlerFunc {
	return func(c *gin.Context) {
		leadID := c.Param("id")
		userID := c.GetString("user_id")

		var lead models.Lead
		if err := db.Where("id = ? AND deleted_at IS NULL", leadID).First(&lead).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Lead not found"})
			return
		}

		now := time.Now()
		userUUID, _ := uuid.Parse(userID)

		if err := db.Model(&lead).Updates(map[string]interface{}{
			"deleted_at": now,
			"deleted_by": userUUID,
		}).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete lead"})
			return
		}

		// Broadcast to WebSocket clients
		if hub != nil {
			payload := websocket.LeadDeletePayload{
				LeadID:      lead.ID,
				UserID:      userUUID,
				StudentName: lead.StudentFirstName + " " + lead.StudentLastName,
			}
			hub.BroadcastLeadDeleted(lead.SchoolID, userUUID, payload)
		}

		c.JSON(http.StatusOK, gin.H{"message": "Lead deleted successfully"})
	}
}

// GetLeadStats returns lead count by status for the Kanban header
func GetLeadStats(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")

		type StatusCount struct {
			Status string `json:"status"`
			Count  int    `json:"count"`
		}

		var stats []StatusCount
		query := db.Model(&models.Lead{}).
			Select("status, COUNT(*) as count").
			Where("deleted_at IS NULL")

		if schoolID != "" {
			query = query.Where("school_id = ?", schoolID)
		}

		query.Group("status").Scan(&stats)

		// Convert to map for easier frontend consumption
		result := make(map[string]int)
		for _, s := range stats {
			result[s.Status] = s.Count
		}

		c.JSON(http.StatusOK, result)
	}
}

// ImportLeadsResult holds the result of a lead import operation
type ImportLeadsResult struct {
	TotalRows        int                  `json:"total_rows"`
	Imported         int                  `json:"imported"`
	Duplicates       int                  `json:"duplicates"`
	Errors           int                  `json:"errors"`
	ErrorDetails     []ImportError        `json:"error_details,omitempty"`
	DuplicateDetails []FuzzyDuplicateInfo `json:"duplicate_details,omitempty"`
	PotentialMatches []PotentialMatchInfo `json:"potential_matches,omitempty"`
	SheetUsed        string               `json:"sheet_used,omitempty"`
	AvailableSheets  []string             `json:"available_sheets,omitempty"`
}

type ImportError struct {
	Row    int    `json:"row"`
	Reason string `json:"reason"`
}

type DuplicateInfo struct {
	Row        int    `json:"row"`
	Email      string `json:"email"`
	Phone      string `json:"phone"`
	ExistingID string `json:"existing_id"`
}

// FuzzyDuplicateInfo represents a fuzzy duplicate with confidence score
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

// PotentialMatchInfo represents a potential match that requires review
type PotentialMatchInfo struct {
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

// FileType represents the type of import file
type FileType string

const (
	FileTypeCSV  FileType = "csv"
	FileTypeXLSX FileType = "xlsx"
	FileTypeXLS  FileType = "xls"
)

// detectFileType determines the file type based on extension
func detectFileType(filename string) FileType {
	ext := strings.ToLower(filepath.Ext(filename))
	switch ext {
	case ".xlsx":
		return FileTypeXLSX
	case ".xls":
		return FileTypeXLS
	case ".csv":
		return FileTypeCSV
	default:
		return FileTypeCSV
	}
}

// getExcelSheetNames returns all sheet names from an Excel file
func getExcelSheetNames(file io.Reader) ([]string, error) {
	// Read all data into memory since excelize needs io.ReaderAt or []byte
	data, err := io.ReadAll(file)
	if err != nil {
		return nil, err
	}

	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	defer f.Close()

	return f.GetSheetList(), nil
}

// excelDateToTime converts an Excel serial date to time.Time
// Excel dates are stored as days since December 30, 1899
func excelDateToTime(excelDate float64) time.Time {
	// Excel incorrectly treats 1900 as a leap year, so we need to handle dates after Feb 28, 1900
	const excelEpoch = "1899-12-30"
	baseTime, _ := time.Parse("2006-01-02", excelEpoch)

	// Adjust for Excel's 1900 leap year bug (dates >= March 1, 1900 are off by 1 day)
	if excelDate > 60 {
		excelDate--
	}

	days := int64(excelDate)
	fraction := excelDate - float64(days)

	// Calculate the date
	result := baseTime.AddDate(0, 0, int(days))

	// Add the fractional day as time
	hours := int(fraction * 24)
	fraction = fraction*24 - float64(hours)
	minutes := int(fraction * 60)
	fraction = fraction*60 - float64(minutes)
	seconds := int(fraction * 60)

	return result.Add(time.Duration(hours)*time.Hour + time.Duration(minutes)*time.Minute + time.Duration(seconds)*time.Second)
}

// formatExcelValue converts an Excel cell value to a string representation
func formatExcelValue(cell string, opts *excelize.Options) string {
	// Try to parse as a number to check if it's a date
	if val, err := strconv.ParseFloat(cell, 64); err == nil {
		// Check if this looks like an Excel date (whole number or has typical date range)
		// Excel dates are typically between 1 (1900-01-01) and ~45000 (2023)
		if val > 1 && val < 50000 {
			// Check if it looks like a date (mostly whole number or with small fraction for time)
			_, frac := math.Modf(val)
			if frac == 0 || (frac > 0 && frac < 1) {
				// This could be a date, format it
				t := excelDateToTime(val)
				// Return in a standard format
				return t.Format("2006-01-02")
			}
		}
	}
	return cell
}

// parseExcelFile parses an Excel file and returns the data as a 2D slice of strings
func parseExcelFile(file io.Reader, sheetName string, headerRow int) ([][]string, []string, error) {
	// Read all data into memory
	data, err := io.ReadAll(file)
	if err != nil {
		return nil, nil, err
	}

	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		return nil, nil, err
	}
	defer f.Close()

	// Get available sheets
	sheets := f.GetSheetList()
	if len(sheets) == 0 {
		return nil, nil, nil
	}

	// Use specified sheet or first sheet
	selectedSheet := sheetName
	if selectedSheet == "" {
		selectedSheet = sheets[0]
	}

	// Get all rows from the sheet
	rows, err := f.GetRows(selectedSheet)
	if err != nil {
		return nil, nil, err
	}

	// Adjust header row (1-indexed in request, 0-indexed in slice)
	if headerRow < 1 {
		headerRow = 1
	}
	headerRowIndex := headerRow - 1

	if headerRowIndex >= len(rows) {
		return nil, sheets, nil
	}

	// Convert rows to string format with Excel date handling
	var result [][]string
	for _, row := range rows[headerRowIndex:] {
		var strRow []string
		for _, cell := range row {
			strRow = append(strRow, formatExcelValue(cell, nil))
		}
		result = append(result, strRow)
	}

	return result, sheets, nil
}

// parseCSVFile parses a CSV file and returns the data as a 2D slice of strings
func parseCSVFile(file io.Reader, headerRow int) ([][]string, error) {
	reader := csv.NewReader(file)

	// Read all rows
	var allRows [][]string
	for {
		record, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, err
		}
		allRows = append(allRows, record)
	}

	// Adjust header row (1-indexed in request, 0-indexed in slice)
	if headerRow < 1 {
		headerRow = 1
	}
	headerRowIndex := headerRow - 1

	if headerRowIndex >= len(allRows) {
		return nil, nil
	}

	return allRows[headerRowIndex:], nil
}

// PreviewLeads returns a preview of the import file without importing
func PreviewLeads() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get file from form
		fileHeader, err := c.FormFile("file")
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File required"})
			return
		}

		file, err := fileHeader.Open()
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot open file"})
			return
		}
		defer file.Close()

		// Get query params
		sheetName := c.Query("sheet")
		headerRowStr := c.Query("header_row")
		headerRow := 1
		if headerRowStr != "" {
			if val, err := strconv.Atoi(headerRowStr); err == nil && val > 0 {
				headerRow = val
			}
		}

		fileType := detectFileType(fileHeader.Filename)

		var rows [][]string
		var availableSheets []string

		switch fileType {
		case FileTypeXLSX, FileTypeXLS:
			// Need to read file into memory for Excel
			data, err := io.ReadAll(file)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot read file"})
				return
			}
			rows, availableSheets, err = parseExcelFile(bytes.NewReader(data), sheetName, headerRow)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot parse Excel file: " + err.Error()})
				return
			}
		default:
			rows, err = parseCSVFile(file, headerRow)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot parse CSV file: " + err.Error()})
				return
			}
		}

		// Return preview (first 10 rows)
		previewRows := 10
		if len(rows) < previewRows {
			previewRows = len(rows)
		}

		c.JSON(http.StatusOK, gin.H{
			"headers":          rows[0],
			"preview_rows":     rows[1:previewRows],
			"total_rows":       len(rows) - 1, // Exclude header
			"available_sheets": availableSheets,
			"file_type":        fileType,
		})
	}
}

// ImportLeads imports leads from a CSV or Excel file with fuzzy duplicate detection
func ImportLeads(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		schoolID := c.GetString("school_id")
		if schoolID == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "School ID required"})
			return
		}
		schoolUUID, _ := uuid.Parse(schoolID)

		// Get file from form
		fileHeader, err := c.FormFile("file")
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "File required"})
			return
		}

		file, err := fileHeader.Open()
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot open file"})
			return
		}
		defer file.Close()

		// Detect file type
		fileType := detectFileType(fileHeader.Filename)

		// Get column mapping from form (JSON string)
		columnMappingStr := c.PostForm("column_mapping")
		columnMapping := make(map[string]int) // field -> column index
		if columnMappingStr != "" {
			if err := json.Unmarshal([]byte(columnMappingStr), &columnMapping); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid column mapping"})
				return
			}
		}

		// Default column mapping if not provided
		if len(columnMapping) == 0 {
			columnMapping = map[string]int{
				"first_name":         0,
				"last_name":          1,
				"email":              2,
				"phone":              3,
				"student_first_name": 4,
				"student_last_name":  5,
				"grade_applying":     6,
				"source":             7,
			}
		}

		// Get fuzzy matching options
		fuzzyEnabled := c.PostForm("fuzzy_enabled") != "false" // Default to true
		fuzzyThresholdStr := c.PostForm("fuzzy_threshold")
		fuzzyThreshold := 0.75 // Default threshold
		if fuzzyThresholdStr != "" {
			if val, err := strconv.ParseFloat(fuzzyThresholdStr, 64); err == nil && val >= 0 && val <= 1 {
				fuzzyThreshold = val
			}
		}

		// Get import mode: "skip_duplicates", "review_potential", or "import_all"
		importMode := c.PostForm("import_mode")
		if importMode == "" {
			importMode = "skip_duplicates" // Default mode
		}

		// Get sheet name (for Excel files)
		sheetName := c.Query("sheet")

		// Get header row
		headerRowStr := c.Query("header_row")
		headerRow := 1
		if headerRowStr != "" {
			if val, err := strconv.Atoi(headerRowStr); err == nil && val > 0 {
				headerRow = val
			}
		}

		result := ImportLeadsResult{
			ErrorDetails:     []ImportError{},
			DuplicateDetails: []FuzzyDuplicateInfo{},
			PotentialMatches: []PotentialMatchInfo{},
		}

		var rows [][]string

		// Parse file based on type
		switch fileType {
		case FileTypeXLSX, FileTypeXLS:
			// Read file into memory for Excel parsing
			data, err := io.ReadAll(file)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot read file"})
				return
			}

			// Get available sheets first
			availableSheets, err := getExcelSheetNames(bytes.NewReader(data))
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot parse Excel file: " + err.Error()})
				return
			}
			result.AvailableSheets = availableSheets

			// Parse the Excel file
			parsedRows, sheets, err := parseExcelFile(bytes.NewReader(data), sheetName, headerRow)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot parse Excel file: " + err.Error()})
				return
			}
			rows = parsedRows
			result.AvailableSheets = sheets

			// Set the sheet used
			if sheetName != "" {
				result.SheetUsed = sheetName
			} else if len(sheets) > 0 {
				result.SheetUsed = sheets[0]
			}

		default:
			// Parse CSV
			parsedRows, err := parseCSVFile(file, headerRow)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot parse CSV file: " + err.Error()})
				return
			}
			rows = parsedRows
		}

		// Skip header row (already done in parsing functions, but data includes header as first row)
		if len(rows) == 0 {
			c.JSON(http.StatusOK, result)
			return
		}

		// Data rows start from index 1 (index 0 is header)
		dataRows := rows[1:]

		rowNum := headerRow + 1 // Start row number after header

		// Fetch all existing leads for this school for fuzzy matching
		var existingLeads []models.Lead
		if fuzzyEnabled {
			db.Where("school_id = ? AND deleted_at IS NULL", schoolUUID).Find(&existingLeads)
		}

		// Prepare duplicate detection config
		config := models.DefaultDuplicateDetectionConfig()
		config.ConfidenceThreshold = fuzzyThreshold

		for _, record := range dataRows {
			result.TotalRows++

			// Extract values based on column mapping
			getValue := func(field string) string {
				if idx, ok := columnMapping[field]; ok && idx < len(record) {
					return strings.TrimSpace(record[idx])
				}
				return ""
			}

			email := getValue("email")
			phone := getValue("phone")
			firstName := getValue("first_name")
			lastName := getValue("last_name")

			// Validate required fields
			if firstName == "" && lastName == "" {
				result.Errors++
				result.ErrorDetails = append(result.ErrorDetails, ImportError{
					Row:    rowNum,
					Reason: "First name or last name required",
				})
				rowNum++
				continue
			}

			// Normalize input values
			normalizedEmail := utils.NormalizeEmail(email)
			normalizedPhone := utils.NormalizePhone(phone)
			normalizedFirstName := utils.NormalizeName(firstName)
			normalizedLastName := utils.NormalizeName(lastName)

			// First, check for exact duplicates
			var existingLead models.Lead
			duplicateQuery := db.Where("school_id = ? AND deleted_at IS NULL", schoolUUID)

			if email != "" && phone != "" {
				duplicateQuery = duplicateQuery.Where("email = ? OR phone = ?", email, phone)
			} else if email != "" {
				duplicateQuery = duplicateQuery.Where("email = ?", email)
			} else if phone != "" {
				duplicateQuery = duplicateQuery.Where("phone = ?", phone)
			}

			exactDuplicate := false
			if email != "" || phone != "" {
				if err := duplicateQuery.First(&existingLead).Error; err == nil {
					exactDuplicate = true
					result.Duplicates++
					result.DuplicateDetails = append(result.DuplicateDetails, FuzzyDuplicateInfo{
						Row:             rowNum,
						Email:           email,
						Phone:           phone,
						FirstName:       firstName,
						LastName:        lastName,
						ExistingID:      existingLead.ID.String(),
						ConfidenceScore: 1.0,
						MatchReason:     string(models.MatchReasonExactEmail),
						MatchedFields:   []string{"email"},
					})
				}
			}

			// Check for fuzzy duplicates if enabled and no exact duplicate found
			var bestFuzzyMatch *models.DuplicateMatch
			if !exactDuplicate && fuzzyEnabled && len(existingLeads) > 0 {
				bestFuzzyMatch = checkFuzzyDuplicate(
					existingLeads,
					normalizedEmail,
					normalizedPhone,
					normalizedFirstName,
					normalizedLastName,
					config,
				)
			}

			// Handle fuzzy matches based on import mode
			if bestFuzzyMatch != nil {
				if bestFuzzyMatch.ConfidenceScore >= config.ConfidenceThreshold {
					// High confidence fuzzy match - treat as duplicate
					result.Duplicates++
					result.DuplicateDetails = append(result.DuplicateDetails, FuzzyDuplicateInfo{
						Row:             rowNum,
						Email:           email,
						Phone:           phone,
						FirstName:       firstName,
						LastName:        lastName,
						ExistingID:      bestFuzzyMatch.LeadID.String(),
						ConfidenceScore: bestFuzzyMatch.ConfidenceScore,
						MatchReason:     string(bestFuzzyMatch.MatchReason),
						MatchedFields:   bestFuzzyMatch.MatchedFields,
					})
					rowNum++
					continue
				} else if importMode == "review_potential" {
					// Medium confidence - flag as potential match for review
					result.PotentialMatches = append(result.PotentialMatches, PotentialMatchInfo{
						Row:             rowNum,
						Email:           email,
						Phone:           phone,
						FirstName:       firstName,
						LastName:        lastName,
						ExistingID:      bestFuzzyMatch.LeadID.String(),
						ConfidenceScore: bestFuzzyMatch.ConfidenceScore,
						MatchReason:     string(bestFuzzyMatch.MatchReason),
						MatchedFields:   bestFuzzyMatch.MatchedFields,
					})
					// Don't skip, just flag - will be imported
				}
			}

			// Skip import if exact duplicate or high confidence fuzzy match
			if exactDuplicate || (bestFuzzyMatch != nil && bestFuzzyMatch.ConfidenceScore >= config.ConfidenceThreshold) {
				rowNum++
				continue
			}

			// Create lead
			source := models.LeadSource(getValue("source"))
			if source == "" {
				source = models.LeadSourceOther
			}

			lead := models.Lead{
				SchoolID:         schoolUUID,
				Status:           models.LeadStatusNew,
				Source:           source,
				FirstName:        firstName,
				LastName:         lastName,
				Email:            email,
				Phone:            phone,
				StudentFirstName: getValue("student_first_name"),
				StudentLastName:  getValue("student_last_name"),
				GradeApplying:    getValue("grade_applying"),
				AcademicYear:     getValue("academic_year"),
			}

			// Handle address if provided
			if addr := getValue("address"); addr != "" {
				lead.Address = &addr
			}

			if err := db.Create(&lead).Error; err != nil {
				result.Errors++
				result.ErrorDetails = append(result.ErrorDetails, ImportError{
					Row:    rowNum,
					Reason: "Database error: " + err.Error(),
				})
			} else {
				result.Imported++
				// Add to existing leads for subsequent duplicate checks in same import
				existingLeads = append(existingLeads, lead)
			}

			rowNum++
		}

		c.JSON(http.StatusOK, result)
	}
}

// checkFuzzyDuplicate checks for fuzzy matches against existing leads
func checkFuzzyDuplicate(
	existingLeads []models.Lead,
	normalizedEmail, normalizedPhone, normalizedFirstName, normalizedLastName string,
	config models.DuplicateDetectionConfig,
) *models.DuplicateMatch {

	var bestMatch *models.DuplicateMatch

	for _, lead := range existingLeads {
		// Normalize lead values
		leadEmail := utils.NormalizeEmail(lead.Email)
		leadPhone := utils.NormalizePhone(lead.Phone)
		leadFirstName := utils.NormalizeName(lead.FirstName)
		leadLastName := utils.NormalizeName(lead.LastName)

		// Calculate individual field similarities
		emailSim := 0.0
		phoneSim := 0.0
		firstNameSim := 0.0
		lastNameSim := 0.0

		if normalizedEmail != "" && leadEmail != "" {
			emailSim = utils.EmailSimilarity(normalizedEmail, leadEmail)
		}
		if normalizedPhone != "" && leadPhone != "" {
			phoneSim = utils.PhoneSimilarity(normalizedPhone, leadPhone)
		}
		if normalizedFirstName != "" && leadFirstName != "" {
			firstNameSim = utils.NameSimilarity(normalizedFirstName, leadFirstName)
		}
		if normalizedLastName != "" && leadLastName != "" {
			lastNameSim = utils.NameSimilarity(normalizedLastName, leadLastName)
		}

		// Calculate name similarity
		nameSim := 0.0
		if firstNameSim > 0 || lastNameSim > 0 {
			nameSim = (firstNameSim + lastNameSim) / 2.0
		}

		// Check if any field exceeds threshold
		hasMatch := false
		matchedFields := []string{}
		matchReasons := []models.MatchReason{}
		scores := models.FieldScores{
			Email:     emailSim,
			Phone:     phoneSim,
			FirstName: firstNameSim,
			LastName:  lastNameSim,
			FullName:  nameSim,
		}

		if emailSim >= config.EmailThreshold {
			hasMatch = true
			matchedFields = append(matchedFields, string(models.MatchedFieldEmail))
			if emailSim < 1.0 {
				matchReasons = append(matchReasons, models.MatchReasonFuzzyEmail)
			} else {
				matchReasons = append(matchReasons, models.MatchReasonExactEmail)
			}
		}

		if phoneSim >= config.PhoneThreshold {
			hasMatch = true
			matchedFields = append(matchedFields, string(models.MatchedFieldPhone))
			if phoneSim < 1.0 {
				matchReasons = append(matchReasons, models.MatchReasonFuzzyPhone)
			} else {
				matchReasons = append(matchReasons, models.MatchReasonExactPhone)
			}
		}

		if nameSim >= config.NameThreshold {
			hasMatch = true
			matchedFields = append(matchedFields, string(models.MatchedFieldFullName))
			if firstNameSim >= config.NameThreshold {
				matchedFields = append(matchedFields, string(models.MatchedFieldFirstName))
			}
			if lastNameSim >= config.NameThreshold {
				matchedFields = append(matchedFields, string(models.MatchedFieldLastName))
			}
			if nameSim < 1.0 {
				matchReasons = append(matchReasons, models.MatchReasonFuzzyName)
			}
		}

		if !hasMatch {
			continue
		}

		// Calculate overall confidence
		confidence := calculateImportConfidence(scores, config)

		// Only consider if above minimum threshold (use half of the main threshold)
		minThreshold := config.ConfidenceThreshold / 2
		if confidence < minThreshold {
			continue
		}

		// Determine primary match reason
		var primaryReason models.MatchReason
		if len(matchReasons) > 1 {
			primaryReason = models.MatchReasonMultiple
		} else if len(matchReasons) == 1 {
			primaryReason = matchReasons[0]
		} else {
			primaryReason = models.MatchReasonFuzzyName
		}

		match := &models.DuplicateMatch{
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

		if bestMatch == nil || match.ConfidenceScore > bestMatch.ConfidenceScore {
			bestMatch = match
		}
	}

	return bestMatch
}

// calculateImportConfidence calculates overall confidence for import duplicate checking
func calculateImportConfidence(scores models.FieldScores, config models.DuplicateDetectionConfig) float64 {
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

// GetImportTemplate returns a CSV template for lead import
func GetImportTemplate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Content-Type", "text/csv")
		c.Header("Content-Disposition", "attachment; filename=lead_import_template.csv")

		writer := csv.NewWriter(c.Writer)
		writer.Write([]string{
			"first_name",
			"last_name",
			"email",
			"phone",
			"student_first_name",
			"student_last_name",
			"grade_applying",
			"academic_year",
			"source",
			"address",
		})
		writer.Write([]string{
			"John",
			"Doe",
			"john.doe@email.com",
			"+923001234567",
			"Jane",
			"Doe",
			"Grade 5",
			"2026-2027",
			"website",
			"123 Main St",
		})
		writer.Flush()
	}
}
