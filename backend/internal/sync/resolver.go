package sync

type Resolution struct {
	Action     string // "accept_local", "accept_server", "manual"
	Resolved   bool
	Reason     string
	NewPayload map[string]interface{}
}

type ResolutionStrategy interface {
	Resolve(local, server LocalRecord) (Resolution, error)
}

type ConflictResolver struct {
	strategies map[string]ResolutionStrategy
}

func NewConflictResolver() *ConflictResolver {
	cr := &ConflictResolver{
		strategies: make(map[string]ResolutionStrategy),
	}
	// Register default strategies
	cr.strategies["grade"] = &AcademicConflictStrategy{}
	cr.strategies["attendance"] = &AttendanceConflictStrategy{}
	return cr
}

func (cr *ConflictResolver) GetStrategy(entityType string) ResolutionStrategy {
	if s, ok := cr.strategies[entityType]; ok {
		return s
	}
	return &LastWriteWinsStrategy{} // Default fallback
}

// --- Strategies ---

// AcademicConflictStrategy: Teacher Authority + Logical Clock
type AcademicConflictStrategy struct{}

func (s *AcademicConflictStrategy) Resolve(local, server LocalRecord) (Resolution, error) {
	// If different teachers edited the same record, flag for manual resolution
	if local.UserID != server.UserID {
		return Resolution{
			Action:   "manual",
			Resolved: false,
			Reason:   "multiple_teachers_edited",
		}, nil
	}

	// Same teacher: Higher version wins
	if local.Version > server.Version {
		return Resolution{Action: "accept_local", Resolved: true}, nil
	}
	return Resolution{Action: "accept_server", Resolved: true}, nil
}

// AttendanceConflictStrategy: Hardware Token Priority
type AttendanceConflictStrategy struct{}

func (s *AttendanceConflictStrategy) Resolve(local, server LocalRecord) (Resolution, error) {
	localHardware := hasHardwareToken(local.Payload)
	serverHardware := hasHardwareToken(server.Payload)

	if localHardware && !serverHardware {
		return Resolution{Action: "accept_local", Resolved: true}, nil
	}
	if !localHardware && serverHardware {
		return Resolution{Action: "accept_server", Resolved: true}, nil
	}

	// Both hardware or both manual: Latest timestamp (ModifiedAt) wins
	if local.ModifiedAt.After(server.ModifiedAt) {
		return Resolution{Action: "accept_local", Resolved: true}, nil
	}
	return Resolution{Action: "accept_server", Resolved: true}, nil
}

// LastWriteWinsStrategy: Simple fallback
type LastWriteWinsStrategy struct{}

func (s *LastWriteWinsStrategy) Resolve(local, server LocalRecord) (Resolution, error) {
	if local.ModifiedAt.After(server.ModifiedAt) {
		return Resolution{Action: "accept_local", Resolved: true}, nil
	}
	return Resolution{Action: "accept_server", Resolved: true}, nil
}

func hasHardwareToken(payload map[string]interface{}) bool {
	if val, ok := payload["device_token"]; ok && val != nil && val != "" {
		return true
	}
	return false
}
