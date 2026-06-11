package controllers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"os"
	"strings"
	"time"

	"golang-api/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Package-level HTTP clients — reuse TCP connections across requests.
var (
	visionClient   = &http.Client{Timeout: 120 * time.Second}
	decisionClient = &http.Client{Timeout: 180 * time.Second}
)

type SchoolNode struct {
	ID                int     `json:"id"`
	Name              string  `json:"name"`
	Latitude          float64 `json:"latitude"`
	Longitude         float64 `json:"longitude"`
	Demand            int     `json:"demand"`
	TimeWindowMinutes float64 `json:"time_window_minutes"`
	FoodCategory      string  `json:"food_category"`
	AssignedMenu      string  `json:"assigned_menu"`
}

type RouteOptimizeRequest struct {
	DepotLat        float64      `json:"depot_lat" binding:"required"`
	DepotLng        float64      `json:"depot_lng" binding:"required"`
	Schools         []SchoolNode `json:"schools" binding:"required"`
	VehicleCapacity int          `json:"vehicle_capacity"`
	MaxTimeMinutes  float64      `json:"max_time_minutes"`
	CourierID       *uint        `json:"courier_id"`
}

func hasFeature(features []string, target string) bool {
	for _, f := range features {
		if f == target {
			return true
		}
	}
	return false
}

func getTenantDB(c *gin.Context) (*gorm.DB, error) {
	dbVal, exists := c.Get("tenantDB")
	if !exists {
		return nil, fmt.Errorf("tenant database connection not found in context")
	}
	db, ok := dbVal.(*gorm.DB)
	if !ok {
		return nil, fmt.Errorf("invalid tenant database connection type")
	}
	return db, nil
}

func getTenantFeatures(c *gin.Context) []string {
	if featuresVal, exists := c.Get("activeFeatures"); exists {
		if features, ok := featuresVal.([]string); ok {
			return features
		}
		if features, ok := featuresVal.([]interface{}); ok {
			strFeatures := make([]string, len(features))
			for i, f := range features {
				if s, ok := f.(string); ok {
					strFeatures[i] = s
				}
			}
			return strFeatures
		}
	}
	return []string{}
}

func pythonAIURL() string {
	url := os.Getenv("PYTHON_AI_URL")
	if url == "" {
		return "http://ai-service:9000"
	}
	return url
}

func AnalyzeInventory(c *gin.Context) {
	features := getTenantFeatures(c)
	if !hasFeature(features, "vision_ai") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Vision AI feature is not enabled for this tenant"})
		return
	}

	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File upload is required"})
		return
	}

	src, err := file.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to open uploaded file"})
		return
	}
	defer src.Close()

	bodyBuf := &bytes.Buffer{}
	bodyWriter := multipart.NewWriter(bodyBuf)

	h := make(textproto.MIMEHeader)
	h.Set("Content-Disposition", fmt.Sprintf(`form-data; name="file"; filename="%s"`, file.Filename))
	contentType := file.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/jpeg"
	}
	h.Set("Content-Type", contentType)

	fileWriter, err := bodyWriter.CreatePart(h)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create multipart form writer"})
		return
	}

	if _, err = io.Copy(fileWriter, src); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to write file buffer"})
		return
	}
	bodyWriter.Close()

	req, err := http.NewRequest("POST", pythonAIURL()+"/vision/analyze/", bodyBuf)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to construct request to AI service"})
		return
	}
	req.Header.Set("Content-Type", bodyWriter.FormDataContentType())
	req.Header.Set("X-Company-ID", fmt.Sprintf("%v", c.MustGet("tenantID")))

	resp, err := visionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "AI service is currently offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "AI service returned error: " + string(respBody)})
		return
	}

	var aiResult struct {
		Ingredients []struct {
			Name      string `json:"name"`
			Quantity  string `json:"quantity"`
			RiskLevel string `json:"risk_level"`
		} `json:"ingredients"`
		UrgencyMin      int     `json:"urgency_min"`
		InferenceTimeMS float64 `json:"inference_time_ms"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&aiResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse response from AI service"})
		return
	}

	rawResponse, err := json.Marshal(aiResult)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize AI result"})
		return
	}

	inventory := models.Inventory{
		ScannedAt:   time.Now(),
		UrgencyMin:  aiResult.UrgencyMin,
		RawResponse: string(rawResponse),
	}

	for _, item := range aiResult.Ingredients {
		inventory.Items = append(inventory.Items, models.InventoryItem{
			Name:      item.Name,
			Quantity:  item.Quantity,
			RiskLevel: item.RiskLevel,
		})
	}

	if err := db.Create(&inventory).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist inventory record to database"})
		return
	}

	c.JSON(http.StatusOK, inventory)
}

func AnalyzeInventoryDraft(c *gin.Context) {
	features := getTenantFeatures(c)
	if !hasFeature(features, "vision_ai") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Vision AI feature is not enabled for this tenant"})
		return
	}

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File upload is required"})
		return
	}

	src, err := file.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to open uploaded file"})
		return
	}
	defer src.Close()

	bodyBuf := &bytes.Buffer{}
	bodyWriter := multipart.NewWriter(bodyBuf)

	h := make(textproto.MIMEHeader)
	h.Set("Content-Disposition", fmt.Sprintf(`form-data; name="file"; filename="%s"`, file.Filename))
	contentType := file.Header.Get("Content-Type")
	if contentType == "" {
		contentType = "image/jpeg"
	}
	h.Set("Content-Type", contentType)

	fileWriter, err := bodyWriter.CreatePart(h)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create multipart form writer"})
		return
	}

	if _, err = io.Copy(fileWriter, src); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to write file buffer"})
		return
	}
	bodyWriter.Close()

	req, err := http.NewRequest("POST", pythonAIURL()+"/vision/analyze/", bodyBuf)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to construct request to AI service"})
		return
	}
	req.Header.Set("Content-Type", bodyWriter.FormDataContentType())
	req.Header.Set("X-Company-ID", fmt.Sprintf("%v", c.MustGet("tenantID")))

	resp, err := visionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "AI service is currently offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "AI service returned error: " + string(respBody)})
		return
	}

	var aiResult struct {
		Ingredients []struct {
			Name      string `json:"name"`
			Quantity  string `json:"quantity"`
			RiskLevel string `json:"risk_level"`
		} `json:"ingredients"`
		UrgencyMin      int     `json:"urgency_min"`
		InferenceTimeMS float64 `json:"inference_time_ms"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&aiResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse response from AI service"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"items":       aiResult.Ingredients,
		"urgency_min": aiResult.UrgencyMin,
	})
}

func SaveCustomInventory(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	var req struct {
		UrgencyMin int `json:"urgency_min"`
		Items      []struct {
			Name      string `json:"name" binding:"required"`
			Quantity  string `json:"quantity"`
			RiskLevel string `json:"risk_level"`
		} `json:"items" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	rawResponse, _ := json.Marshal(req)

	inventory := models.Inventory{
		ScannedAt:   time.Now(),
		UrgencyMin:  req.UrgencyMin,
		RawResponse: string(rawResponse),
	}

	for _, item := range req.Items {
		inventory.Items = append(inventory.Items, models.InventoryItem{
			Name:      item.Name,
			Quantity:  item.Quantity,
			RiskLevel: item.RiskLevel,
		})
	}

	if err := db.Create(&inventory).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist inventory record to database: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "inventory": inventory})
}

func ConsumeIngredients(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	var req struct {
		MenuName    string   `json:"menu_name" binding:"required"`
		Ingredients []string `json:"ingredients" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	// Deactivate any matching records by removing them from inventory_items
	for _, name := range req.Ingredients {
		db.Where("name LIKE ?", "%"+name+"%").Delete(&models.InventoryItem{})
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Bahan makanan berhasil diperbarui di database"})
}

func GetInventoryItems(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	var items []models.InventoryItem
	err = db.Find(&items).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, items)
}

func SuggestMenu(c *gin.Context) {
	features := getTenantFeatures(c)
	if !hasFeature(features, "nemotron_ai") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Nemotron AI feature is not enabled for this tenant"})
		return
	}

	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	var items []models.InventoryItem
	err = db.Find(&items).Error
	if err != nil || len(items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak ada bahan makanan di database. Silakan scan nota terlebih dahulu."})
		return
	}

	type IngredientPayload struct {
		Name string `json:"name"`
	}
	var ingredientsPayload []IngredientPayload
	for _, item := range items {
		ingredientsPayload = append(ingredientsPayload, IngredientPayload{Name: item.Name})
	}

	reqBody, err := json.Marshal(gin.H{"ingredients": ingredientsPayload})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize ingredients payload"})
		return
	}

	req, err := http.NewRequest("POST", pythonAIURL()+"/decision/suggest-menu", bytes.NewBuffer(reqBody))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to construct request to AI service"})
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Company-ID", fmt.Sprintf("%v", c.MustGet("tenantID")))

	resp, err := decisionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "AI service is offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "AI service returned error: " + string(respBody)})
		return
	}

	var aiResult struct {
		SuggestedMenu   string  `json:"suggested_menu"`
		Reasoning       string  `json:"reasoning"`
		InferenceTimeMS float64 `json:"inference_time_ms"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&aiResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse menu suggestion"})
		return
	}

	menu := models.Menu{
		SuggestedMenu: aiResult.SuggestedMenu,
		Reasoning:     aiResult.Reasoning,
		GeneratedAt:   time.Now(),
	}

	if err := db.Create(&menu).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist menu suggestion to database"})
		return
	}

	c.JSON(http.StatusOK, menu)
}

func CalculateEpsilon(c *gin.Context) {
	features := getTenantFeatures(c)
	if !hasFeature(features, "nemotron_ai") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Nemotron AI feature is not enabled for this tenant"})
		return
	}

	var requestBody struct {
		MenuName string `json:"menu_name" binding:"required"`
	}
	if err := c.ShouldBindJSON(&requestBody); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	reqBody, err := json.Marshal(requestBody)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize request"})
		return
	}

	req, err := http.NewRequest("POST", pythonAIURL()+"/decision/calculate-epsilon", bytes.NewBuffer(reqBody))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to construct request to AI service"})
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Company-ID", fmt.Sprintf("%v", c.MustGet("tenantID")))

	resp, err := decisionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "AI service is offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "AI service returned error: " + string(respBody)})
		return
	}

	var aiResult struct {
		Category        string  `json:"category"`
		EpsilonScore    float64 `json:"epsilon_score"`
		Reasoning       string  `json:"reasoning"`
		InferenceTimeMS float64 `json:"inference_time_ms"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&aiResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse epsilon response"})
		return
	}

	c.JSON(http.StatusOK, aiResult)
}

func OptimizeRoute(c *gin.Context) {
	features := getTenantFeatures(c)
	if !hasFeature(features, "routing_optimization") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Routing Optimization feature is not enabled for this tenant"})
		return
	}

	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	var requestBody RouteOptimizeRequest
	if err := c.ShouldBindJSON(&requestBody); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	if requestBody.VehicleCapacity == 0 {
		requestBody.VehicleCapacity = 100
	}
	if requestBody.MaxTimeMinutes == 0 {
		requestBody.MaxTimeMinutes = 180.0
	}

	reqBody, err := json.Marshal(requestBody)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize routing request"})
		return
	}

	req, err := http.NewRequest("POST", pythonAIURL()+"/routing/optimize", bytes.NewBuffer(reqBody))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to construct request to AI service"})
		return
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := decisionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "AI service is offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "AI service returned error: " + string(respBody)})
		return
	}

	var aiResult struct {
		Route []struct {
			Sequence             int     `json:"sequence"`
			SchoolID             int     `json:"school_id"`
			SchoolName           string  `json:"school_name"`
			EstimatedMinutes     float64 `json:"estimated_minutes"`
			DistanceKM           float64 `json:"distance_km"`
			SpoilageRisk         string  `json:"spoilage_risk"`
			MinutesUntilSpoilage float64 `json:"minutes_until_spoilage"`
		} `json:"route"`
		TotalSchools    int     `json:"total_schools"`
		ModelType       string  `json:"model_type"`
		Device          string  `json:"device"`
		InferenceTimeMS float64 `json:"inference_time_ms"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&aiResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse routing optimization response"})
		return
	}

	// Map request school details back to AI result steps to preserve assignments
	type ResponseStep struct {
		Sequence             int     `json:"sequence"`
		SchoolID             int     `json:"school_id"`
		SchoolName           string  `json:"school_name"`
		Latitude             float64 `json:"latitude"`
		Longitude            float64 `json:"longitude"`
		EstimatedMinutes     float64 `json:"estimated_minutes"`
		DistanceKM           float64 `json:"distance_km"`
		SpoilageRisk         string  `json:"spoilage_risk"`
		MinutesUntilSpoilage float64 `json:"minutes_until_spoilage"`
		FoodCategory         string  `json:"food_category"`
		AssignedMenu         string  `json:"assigned_menu"`
		FoodType             string  `json:"food_type"` // Parity with mobile app
	}

	var responseSteps []ResponseStep
	for _, step := range aiResult.Route {
		var matchedCategory string
		var matchedMenu string
		var lat float64
		var lng float64
		for _, s := range requestBody.Schools {
			if s.ID == step.SchoolID {
				matchedCategory = s.FoodCategory
				matchedMenu = s.AssignedMenu
				lat = s.Latitude
				lng = s.Longitude
				break
			}
		}
		responseSteps = append(responseSteps, ResponseStep{
			Sequence:             step.Sequence,
			SchoolID:             step.SchoolID,
			SchoolName:           step.SchoolName,
			Latitude:             lat,
			Longitude:            lng,
			EstimatedMinutes:     step.EstimatedMinutes,
			DistanceKM:           step.DistanceKM,
			SpoilageRisk:         step.SpoilageRisk,
			MinutesUntilSpoilage: step.MinutesUntilSpoilage,
			FoodCategory:         matchedCategory,
			AssignedMenu:         matchedMenu,
			FoodType:             matchedMenu, // food_type for mobile compatibility
		})
	}

	routeDataJSON, err := json.Marshal(responseSteps)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize route data"})
		return
	}

	// Use descriptive variable name to avoid shadowing the 'log' standard library
	routingLog := models.RoutingLog{
		CourierID:    requestBody.CourierID,
		DepotLat:     requestBody.DepotLat,
		DepotLng:     requestBody.DepotLng,
		TotalSchools: aiResult.TotalSchools,
		RouteData:    string(routeDataJSON),
		OptimizedAt:  time.Now(),
	}

	if err := db.Create(&routingLog).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to persist routing log to database"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"route":             responseSteps,
		"total_schools":     aiResult.TotalSchools,
		"model_type":        aiResult.ModelType,
		"inference_time_ms": aiResult.InferenceTimeMS,
		"log_id":            routingLog.ID,
	})
}

type LatLngPoint struct {
	Lat float64 `json:"lat" binding:"required"`
	Lng float64 `json:"lng" binding:"required"`
}

type GeometryRequest struct {
	Points []LatLngPoint `json:"points" binding:"required"`
}

func GetRouteGeometry(c *gin.Context) {
	var req GeometryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	if len(req.Points) < 2 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "At least 2 points are required"})
		return
	}

	// Format coordinates as "lng,lat;lng,lat;..."
	var coords []string
	for _, pt := range req.Points {
		coords = append(coords, fmt.Sprintf("%f,%f", pt.Lng, pt.Lat))
	}
	coordsStr := strings.Join(coords, ";")

	osrmBase := os.Getenv("OSRM_BASE_URL")
	if osrmBase == "" {
		if os.Getenv("RUNNING_IN_DOCKER") == "true" {
			osrmBase = "http://host.docker.internal:5000"
		} else {
			osrmBase = "http://127.0.0.1:5000"
		}
	}

	osrmURL := fmt.Sprintf("%s/route/v1/driving/%s?overview=full&geometries=polyline", osrmBase, coordsStr)

	resp, err := http.Get(osrmURL)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "OSRM routing service is offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "OSRM service returned error: " + string(respBody)})
		return
	}

	var osrmResp struct {
		Code   string `json:"code"`
		Routes []struct {
			Geometry string  `json:"geometry"`
			Distance float64 `json:"distance"`
			Duration float64 `json:"duration"`
		} `json:"routes"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&osrmResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse OSRM response"})
		return
	}

	if len(osrmResp.Routes) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "No route found"})
		return
	}

	route := osrmResp.Routes[0]

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"geometry": route.Geometry,
			"distance": route.Distance,
			"duration": route.Duration,
		},
	})
}

func GetMenus(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	var menus []models.Menu
	err = db.Order("created_at desc").Limit(30).Find(&menus).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, menus)
}

func GetActiveMenu(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	var menu models.Menu
	err = db.Where("is_active = ?", true).Order("created_at desc").First(&menu).Error
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "No active menu found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"menu":    menu,
	})
}

func SaveActiveMenu(c *gin.Context) {
	db, err := getTenantDB(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	var req struct {
		SuggestedMenu string  `json:"suggested_menu" binding:"required"`
		Category      string  `json:"category" binding:"required"`
		EpsilonScore  float64 `json:"epsilon_score" binding:"required"`
		Reasoning     string  `json:"reasoning"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body: " + err.Error()})
		return
	}

	// Deactivate previous active menus
	db.Model(&models.Menu{}).Where("is_active = ?", true).Update("is_active", false)

	menu := models.Menu{
		SuggestedMenu: req.SuggestedMenu,
		Category:      req.Category,
		EpsilonScore:  req.EpsilonScore,
		Reasoning:     req.Reasoning,
		IsActive:      true,
		GeneratedAt:   time.Now(),
		CreatedAt:     time.Now(),
	}

	if err := db.Create(&menu).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save menu: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"menu":    menu,
	})
}

func GetCouriers(c *gin.Context) {
	laravelURL := os.Getenv("LARAVEL_CONTROL_PLANE_URL")
	if laravelURL == "" {
		laravelURL = "http://laravel-admin:8000"
	}
	req, err := http.NewRequest("GET", laravelURL+"/api/couriers", nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create request: " + err.Error()})
		return
	}
	req.Header.Set("X-API-Key", c.GetHeader("X-API-Key"))

	resp, err := decisionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Laravel control plane offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "Laravel returned error: " + string(respBody)})
		return
	}

	var data interface{}
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to decode response: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, data)
}

func GetLatestRoute(c *gin.Context) {
	laravelURL := os.Getenv("LARAVEL_CONTROL_PLANE_URL")
	if laravelURL == "" {
		laravelURL = "http://laravel-admin:8000"
	}
	
	courierID := c.Query("courier_id")
	url := laravelURL + "/api/routing/log/latest"
	if courierID != "" {
		url += "?courier_id=" + courierID
	}

	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create request: " + err.Error()})
		return
	}
	req.Header.Set("X-API-Key", c.GetHeader("X-API-Key"))

	resp, err := decisionClient.Do(req)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Laravel control plane offline: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		c.JSON(resp.StatusCode, gin.H{"error": "Laravel returned error: " + string(respBody)})
		return
	}

	var responseData interface{}
	if err := json.NewDecoder(resp.Body).Decode(&responseData); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to decode response: " + err.Error()})
		return
	}
	c.JSON(http.StatusOK, responseData)
}
