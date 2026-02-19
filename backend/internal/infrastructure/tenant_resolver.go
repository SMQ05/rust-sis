package infrastructure

import (
    "context"
    "fmt"
    "regexp"
    "strings"
    
    "github.com/gin-gonic/gin"
    "github.com/google/uuid"
    "github.com/sis/backend/internal/models"
    "gorm.io/gorm"
)

// validIdentifier ensures a schema name contains only safe characters (letters, digits, underscores)
var validIdentifier = regexp.MustCompile(`^[a-zA-Z_][a-zA-Z0-9_]*$`)

type TenantContext struct {
    ID       uuid.UUID
    Schema   string
    Tier     string
    UserID   uuid.UUID
    Features map[string]bool
}

// DB resolver that switches schemas
type TenantDBResolver struct {
    masterDB *gorm.DB // public schema
}

func NewTenantDBResolver(db *gorm.DB) *TenantDBResolver {
    return &TenantDBResolver{masterDB: db}
}

func (r *TenantDBResolver) GetMasterDB() *gorm.DB {
    return r.masterDB
}

func (r *TenantDBResolver) WithTenant(ctx context.Context, tenantID uuid.UUID) (*gorm.DB, error) {
    var tenant models.Tenant
    if err := r.masterDB.First(&tenant, "id = ?", tenantID).Error; err != nil {
        return nil, err
    }
    
    if tenant.DeletedAt != nil {
        return nil, fmt.Errorf("tenant suspended")
    }
    
    if tenant.DBSchema == "" {
        return nil, fmt.Errorf("tenant schema not configured")
    }
    
    // Validate schema name to prevent SQL injection
    if !validIdentifier.MatchString(tenant.DBSchema) {
        return nil, fmt.Errorf("invalid schema name")
    }
    
    // Clone connection, set search path
    tx := r.masterDB.Session(&gorm.Session{
        PrepareStmt: true,
        Context:     ctx,
    })
    
    // Set search_path to isolated schema using validated identifier
    if err := tx.Exec(fmt.Sprintf("SET search_path TO %s, public", tenant.DBSchema)).Error; err != nil {
        return nil, err
    }

    // Set RLS context variables for this session if user is present
    // Set RLS context variables - UUID validated above to prevent SQL injection
    if val, ok := ctx.Value("userID").(string); ok && val != "" {
        if _, err := uuid.Parse(val); err != nil {
            return nil, fmt.Errorf("invalid user ID format")
        }
        tx = tx.Exec(fmt.Sprintf("SET app.current_user_id = '%s'", val))
    }
    
    return tx, nil
}

// Gin middleware to resolve tenant from request
func TenantMiddleware(resolver *TenantDBResolver) gin.HandlerFunc {
    return func(c *gin.Context) {
        // 1. Extract from subdomain: school1.sis-platform.com
        host := c.Request.Host
        parts := strings.Split(host, ".")
        var subdomain string
        
        // Handle localhost or IP access for dev
        if len(parts) > 0 && parts[0] != "localhost" && !strings.Contains(parts[0], ":") {
            subdomain = parts[0]
        } else {
            // Fallback to header for testing/dev
            subdomain = c.GetHeader("X-Tenant-ID")
        }
        
        if subdomain == "" {
            // For public routes that don't need tenant, or root admin
            c.Next()
            return
        }
        
        // 2. Lookup tenant (Cache logic would go here)
        var tenant models.Tenant
        if err := resolver.masterDB.Where("subdomain = ? OR id::text = ?", subdomain, subdomain).First(&tenant).Error; err != nil {
            c.AbortWithStatusJSON(404, gin.H{"error": "Tenant not found"})
            return
        }
        
        // 3. Set in context
        tenantCtx := TenantContext{
            ID:     tenant.ID,
            Schema: tenant.DBSchema,
            Tier:   string(tenant.SubscriptionTier),
        }
        
        c.Set("tenant", tenantCtx)
        ctx := context.WithValue(c.Request.Context(), "tenant", tenantCtx)
        c.Request = c.Request.WithContext(ctx)
        
        c.Next()
    }
}
