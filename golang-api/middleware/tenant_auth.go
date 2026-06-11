package middleware

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"golang-api/models"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

type MysqlCredentials struct {
	Host     string `json:"host"`
	Port     string `json:"port"`
	Database string `json:"database"`
	Username string `json:"username"`
	Password string `json:"password"`
}

type TenantVerifyResponse struct {
	ID               uint             `json:"id"`
	Name             string           `json:"name"`
	Domain           string           `json:"domain"`
	ActiveFeatures   []string         `json:"active_features"`
	MysqlCredentials MysqlCredentials `json:"mysql_credentials"`
	BrandingConfig   interface{}      `json:"branding_config"`
}

// connections uses tenantID (uint) as key — never the API Key.
// sync.Map is safe for concurrent read/write without explicit locking.
var connections sync.Map // key: uint (tenantID), value: *gorm.DB

// verifyClient is a package-level singleton to reuse TCP connections across requests.
var verifyClient = &http.Client{Timeout: 15 * time.Second}

func TenantAuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		apiKey := c.GetHeader("X-API-Key")
		if apiKey == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing X-API-Key header"})
			c.Abort()
			return
		}

		laravelURL := os.Getenv("LARAVEL_CONTROL_PLANE_URL")
		if laravelURL == "" {
			laravelURL = "http://laravel-admin:8000"
		}

		req, err := http.NewRequest("POST", laravelURL+"/api/tenants/verify", http.NoBody)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create request to verification plane"})
			c.Abort()
			return
		}
		req.Header.Set("X-API-Key", apiKey)
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json")

		resp, err := verifyClient.Do(req)
		if err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Central verification plane is unavailable: " + err.Error()})
			c.Abort()
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode != http.StatusOK {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or inactive API Key"})
			c.Abort()
			return
		}

		var tenant TenantVerifyResponse
		if err := json.NewDecoder(resp.Body).Decode(&tenant); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse tenant metadata"})
			c.Abort()
			return
		}

		db, err := getOrCreateTenantDB(tenant)
		if err != nil {
			log.Printf("WARNING: Tenant DB unavailable for tenant %d: %v", tenant.ID, err)
			// Don't abort — config endpoint doesn't need DB
			c.Set("tenantDB", nil)
		} else {
			c.Set("tenantDB", db)
		}

		c.Set("tenantID", tenant.ID)
		c.Set("tenantName", tenant.Name)
		c.Set("activeFeatures", tenant.ActiveFeatures)
		c.Set("brandingConfig", tenant.BrandingConfig)

		c.Next()
	}
}

// getOrCreateTenantDB returns an existing *gorm.DB for the tenant or creates one.
// It uses sync.Map.LoadOrStore to prevent duplicate connections under concurrent load.
func getOrCreateTenantDB(tenant TenantVerifyResponse) (*gorm.DB, error) {
	// Fast path: connection already exists
	if existing, ok := connections.Load(tenant.ID); ok {
		return existing.(*gorm.DB), nil
	}

	// Slow path: create new connection
	newDB, err := openTenantDB(tenant)
	if err != nil {
		return nil, err
	}

	// LoadOrStore: only one goroutine wins. Losers close their newly created DB.
	actual, loaded := connections.LoadOrStore(tenant.ID, newDB)
	if loaded {
		// Another goroutine stored first — close ours to prevent connection leak
		if sqlDB, err := newDB.DB(); err == nil {
			sqlDB.Close()
		}
		return actual.(*gorm.DB), nil
	}

	return newDB, nil
}

func openTenantDB(tenant TenantVerifyResponse) (*gorm.DB, error) {
	creds := tenant.MysqlCredentials
	dsnHost := creds.Host
	dsnPassword := creds.Password

	if os.Getenv("RUNNING_IN_DOCKER") == "true" {
		if creds.Host == "127.0.0.1" || creds.Host == "localhost" {
			dsnHost = "db"
		}
	} else {
		if creds.Host == "db" {
			dsnHost = "127.0.0.1"
		}
		if creds.Username == "root" && (creds.Password == "root" ||
			creds.Password == "change_me_in_production" ||
			creds.Password == "changeme_in_production") {
			dsnPassword = ""
		}
	}

	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		creds.Username,
		dsnPassword,
		dsnHost,
		creds.Port,
		creds.Database,
	)

	gormCfg := &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	}

	db, err := gorm.Open(mysql.Open(dsn), gormCfg)
	if err != nil {
		return nil, fmt.Errorf("failed to connect to tenant DB: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("failed to get sql.DB handle: %w", err)
	}
	sqlDB.SetMaxIdleConns(10)
	sqlDB.SetMaxOpenConns(50)
	sqlDB.SetConnMaxLifetime(time.Hour)

	// Run migrations once per new connection
	if err := runMigrations(db, tenant.ID); err != nil {
		return nil, err
	}

	return db, nil
}

// migrationTracker ensures AutoMigrate runs only once per tenant DB connection lifetime.
var migrationTracker sync.Map // key: uint (tenantID), value: struct{}

func runMigrations(db *gorm.DB, tenantID uint) error {
	// Already migrated for this tenant session — skip
	if _, alreadyDone := migrationTracker.LoadOrStore(tenantID, struct{}{}); alreadyDone {
		return nil
	}

	log.Printf("Running DB migrations for tenant ID %d...", tenantID)
	err := db.AutoMigrate(
		&models.Inventory{},
		&models.InventoryItem{},
		&models.Menu{},
		&models.RoutingLog{},
	)
	if err != nil {
		// Remove from tracker so it can be retried on next request
		migrationTracker.Delete(tenantID)
		return fmt.Errorf("migration failed for tenant %d: %w", tenantID, err)
	}
	log.Printf("Migrations completed for tenant ID %d.", tenantID)
	return nil
}
