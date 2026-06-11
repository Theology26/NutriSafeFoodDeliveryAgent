package main

import (
	"log"
	"net/http"
	"os"

	"golang-api/controllers"
	"golang-api/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found, reading configuration from environment variables")
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Recovery())

	logConfig := gin.LoggerConfig{
		Formatter: func(params gin.LogFormatterParams) string {
			return params.TimeStamp.Format("2006-01-02 15:04:05") + " | " +
				params.Method + " " + params.Path + " " +
				params.ClientIP + " " +
				params.ErrorMessage + "\n"
		},
	}
	r.Use(gin.LoggerWithConfig(logConfig))

	corsConfig := cors.DefaultConfig()
	corsConfig.AllowAllOrigins = true
	corsConfig.AllowHeaders = []string{"Origin", "Content-Length", "Content-Type", "Authorization", "X-API-Key"}
	corsConfig.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
	r.Use(cors.New(corsConfig))

	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "healthy",
			"service": "Nutri-Safe Delivery API Gateway",
		})
	})

	// Public auth route — does not require X-API-Key
	r.POST("/api/auth/login", controllers.LoginWithCredentials)

	api := r.Group("/api")
	api.Use(middleware.TenantAuthMiddleware())
	{
		api.POST("/vision/analyze", controllers.AnalyzeInventory)
		api.POST("/vision/analyze-draft", controllers.AnalyzeInventoryDraft)
		api.POST("/inventory", controllers.SaveCustomInventory)
		api.GET("/inventory/items", controllers.GetInventoryItems)
		api.POST("/inventory/consume", controllers.ConsumeIngredients)
		api.POST("/decision/suggest-menu", controllers.SuggestMenu)
		api.POST("/decision/calculate-epsilon", controllers.CalculateEpsilon)
		api.POST("/routing/optimize", controllers.OptimizeRoute)
		api.POST("/routing/geometry", controllers.GetRouteGeometry)
		api.GET("/menus", controllers.GetMenus)
		api.GET("/menu/active", controllers.GetActiveMenu)
		api.POST("/menu/active", controllers.SaveActiveMenu)
		api.GET("/couriers", controllers.GetCouriers)
		api.GET("/routing/log/latest", controllers.GetLatestRoute)

		api.GET("/tenant/config", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{
				"tenant_id":       c.MustGet("tenantID"),
				"tenant_name":     c.MustGet("tenantName"),
				"active_features": c.MustGet("activeFeatures"),
				"branding_config": c.MustGet("brandingConfig"),
			})
		})
	}

	log.Printf("Starting API Gateway server on port %s...", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
