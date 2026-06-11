package models

import (
	"time"

	"gorm.io/gorm"
)

type Inventory struct {
	ID          uint            `gorm:"primaryKey" json:"id"`
	ScannedAt   time.Time       `json:"scanned_at"`
	UrgencyMin  int             `json:"urgency_min"`
	RawResponse string          `gorm:"type:text" json:"raw_response"`
	Items       []InventoryItem `gorm:"foreignKey:InventoryID;constraint:OnDelete:CASCADE" json:"items"`
	CreatedAt   time.Time       `json:"created_at"`
	UpdatedAt   time.Time       `json:"updated_at"`
}

// InventoryItem embeds gorm.Model for auto timestamps, soft-delete, and primary key.
// InventoryID is indexed for efficient join queries.
type InventoryItem struct {
	gorm.Model
	InventoryID uint   `gorm:"index;not null" json:"inventory_id"`
	Name        string `gorm:"size:255;not null" json:"name"`
	Quantity    string `gorm:"size:100" json:"quantity"`
	RiskLevel   string `gorm:"size:50" json:"risk_level"`
}

type Menu struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	SuggestedMenu string    `gorm:"size:500" json:"suggested_menu"`
	Reasoning     string    `gorm:"type:text" json:"reasoning"`
	Category      string    `gorm:"size:100;default:'Basah'" json:"category"`
	EpsilonScore  float64   `gorm:"default:0.5" json:"epsilon_score"`
	IsActive      bool      `gorm:"default:false" json:"is_active"`
	GeneratedAt   time.Time `json:"generated_at"`
	CreatedAt     time.Time `json:"created_at"`
}

type RoutingLog struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	CourierID    *uint     `json:"courier_id"`
	DepotLat     float64   `json:"depot_lat"`
	DepotLng     float64   `json:"depot_lng"`
	TotalSchools int       `json:"total_schools"`
	RouteData    string    `gorm:"type:text" json:"route_data"`
	OptimizedAt  time.Time `json:"optimized_at"`
	CreatedAt    time.Time `json:"created_at"`
}
