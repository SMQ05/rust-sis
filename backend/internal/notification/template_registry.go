package notification

import (
	"encoding/json"
	"fmt"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// TenantTemplate overrides system templates
type TenantTemplate struct {
	ID             uuid.UUID `gorm:"type:uuid;primary_key;default:uuid_generate_v4()"`
	TenantID       uuid.UUID `gorm:"type:uuid;not null;index"`
	EventType      string    `gorm:"size:100;not null;index"`
	TemplateName   string    `gorm:"size:255;not null"`
	ComponentsJSON []byte    `gorm:"type:jsonb"`
}

type TemplateDef struct {
	Name       string
	Components []TemplateComponent
}

type TemplateRegistry struct {
	db *gorm.DB
}

func NewTemplateRegistry(db *gorm.DB) *TemplateRegistry {
	return &TemplateRegistry{db: db}
}

// GetTemplate resolves the appropriate template for a tenant and event
func (tr *TemplateRegistry) GetTemplate(eventType string, tenantID uuid.UUID) (*TemplateDef, error) {
	// Check tenant-specific override first
	var tenantTemplate TenantTemplate
	err := tr.db.Where("tenant_id = ? AND event_type = ?", tenantID, eventType).First(&tenantTemplate).Error
	if err == nil {
		var components []TemplateComponent
		if len(tenantTemplate.ComponentsJSON) > 0 {
			json.Unmarshal(tenantTemplate.ComponentsJSON, &components)
		}
		return &TemplateDef{
			Name:       tenantTemplate.TemplateName,
			Components: components,
		}, nil
	}

	// Fallback to system default
	switch eventType {
	case "assignment_due":
		return &TemplateDef{
			Name: "assignment_reminder_v1",
			Components: []TemplateComponent{
				{Type: "header", Parameters: []Param{{Type: "text", Text: "Assignment Due"}}},
				{Type: "body", Parameters: []Param{
					{Type: "text", Text: "{{student_name}}"},
					{Type: "text", Text: "{{subject}}"},
					{Type: "text", Text: "{{due_date}}"},
				}},
				{Type: "button", SubType: "url", Parameters: []Param{{Type: "text", Text: "{{portal_url}}"}}},
			},
		}, nil
	case "approval_request":
		return &TemplateDef{
			Name: "approval_request_v1",
			Components: []TemplateComponent{
				{Type: "body", Parameters: []Param{
					{Type: "text", Text: "{{requestor_name}}"},
					{Type: "text", Text: "{{action_type}}"},
					{Type: "text", Text: "{{entity_type}}: {{entity_name}}"},
				}},
			},
		}, nil
	}
	return nil, fmt.Errorf("template_not_found")
}
