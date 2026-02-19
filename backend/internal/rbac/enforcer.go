package rbac

import (
	"log"

	"github.com/casbin/casbin/v3"
	"github.com/casbin/casbin/v3/model"
	gormadapter "github.com/casbin/gorm-adapter/v3"
	"gorm.io/gorm"
)

var Enforcer *casbin.Enforcer

// InitEnforcer initializes the Casbin enforcer with GORM adapter
func InitEnforcer(db *gorm.DB) error {
	// Initialize GORM adapter
	adapter, err := gormadapter.NewAdapterByDB(db)
	if err != nil {
		return err
	}

	// Load model from string (RBAC with domains/tenants)
	// r = sub, dom, obj, act
	// p = sub, dom, obj, act
	// g = _, _, _ (user, role, domain)
	m, err := model.NewModelFromString(`
		[request_definition]
		r = sub, dom, obj, act

		[policy_definition]
		p = sub, dom, obj, act

		[role_definition]
		g = _, _, _

		[policy_effect]
		e = some(where (p.eft == allow))

		[matchers]
		m = g(r.sub, p.sub, r.dom) && r.dom == p.dom && r.obj == p.obj && r.act == p.act || \
		    r.sub == "root"
	`)
	if err != nil {
		return err
	}

	Enforcer, err = casbin.NewEnforcer(m, adapter)
	if err != nil {
		return err
	}

	// Load policies from DB
	if err := Enforcer.LoadPolicy(); err != nil {
		return err
	}

	log.Println("✅ Casbin RBAC Enforcer initialized")
	return nil
}

// SeedDefaultPolicies adds default rules if they don't exist
func SeedDefaultPolicies() {
	// Structure: sub, dom, obj, act
	policies := [][]string{
		{"institute_owner", "*", "grade", "read"},
		{"institute_owner", "*", "report", "read"},
		{"teacher", "*", "grade", "write"},
		{"teacher", "*", "assignment", "write"},
		{"admin", "*", "user", "write"},
		{"admin", "*", "user", "delete"}, // Soft delete
	}

	for _, policy := range policies {
		Enforcer.AddPolicy(policy)
	}

	// Role definitions (inheritance)
	// g(user, role, domain) policies are dynamic, but we can define hierarchy here if needed
	// Example: g(admin, staff, domain)
}
