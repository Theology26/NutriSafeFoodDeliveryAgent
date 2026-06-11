package controllers

import (
	"bytes"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

// LoginWithCredentials proxies Email/Password login to the Laravel control
// plane and returns the resolved tenant api_key. Public endpoint — no
// X-API-Key required.
// LoginWithCredentials mocks a successful login for local testing/frontend work.
// It bypasses the Laravel control plane and returns a valid mock api_key and dynamic URL.
func LoginWithCredentials(c *gin.Context) {
	var body loginRequest
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "email and password required"})
		return
	}

	// Determine role based on email input for easy multi-role testing
	role := "admin"
	name := "Super Admin"
	if bytes.Contains([]byte(body.Email), []byte("courier")) {
		role = "courier"
		name = "Eco Rider Courier"
	} else if bytes.Contains([]byte(body.Email), []byte("kitchen")) {
		role = "kitchen"
		name = "Kitchen Chef"
	}

	// Dynamically build api_url from request host to support emulators and local network devices
	scheme := "http"
	if c.Request.TLS != nil {
		scheme = "https"
	}
	dynamicAPIURL := fmt.Sprintf("%s://%s", scheme, c.Request.Host)

	// Determine tenant, API Key and Tenant Name based on email
	apiKey := "nutri_key_001_restaurant"
	tenantName := "Restaurant Sehat Jaya"
	if bytes.Contains([]byte(body.Email), []byte("2")) || bytes.Contains([]byte(body.Email), []byte("courier3")) {
		apiKey = "nutri_key_002_catering"
		tenantName = "Catering Berkah"
	}

	// Mock response mirroring Laravel's AuthController format
	mockResp := map[string]interface{}{
		"api_key":     apiKey,
		"tenant_name": tenantName,
		"api_url":     dynamicAPIURL,
		"user": map[string]interface{}{
			"id":    1,
			"name":  name,
			"email": body.Email,
			"role":  role,
		},
	}

	c.JSON(http.StatusOK, mockResp)
}
