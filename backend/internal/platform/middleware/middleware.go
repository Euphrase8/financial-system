// Package middleware holds cross-cutting HTTP behavior.
package middleware

import (
	"crypto/rand"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/response"
)

const maxBody = 1 << 20 // 1 MiB

// uploads are the only routes that take more: a file of 5 MB with its form around it.
var uploads = map[string]int64{"/api/v1/attachments": 6 << 20, "/api/v1/capture/import": 6 << 20, "/api/v1/capture/import/save": 6 << 20}

func bodyLimit(route string) int64 {
	if limit, ok := uploads[route]; ok {
		return limit
	}
	return maxBody
}

func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		id := rand.Text()
		c.Set(response.RequestIDKey, id)
		c.Header("X-Request-ID", id)
		c.Request = c.Request.WithContext(audit.WithRequestID(c.Request.Context(), id))
		c.Next()
	}
}

// Log records the route pattern, not the raw URL, so queries stay out of logs.
func Log() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		slog.InfoContext(c.Request.Context(), "request",
			"method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(),
			"ms", time.Since(start).Milliseconds(), "request_id", c.GetString(response.RequestIDKey))
	}
}

func Recover() gin.HandlerFunc {
	return gin.CustomRecoveryWithWriter(nil, func(c *gin.Context, recovered any) {
		response.Fail(c, fmt.Errorf("panic: %v", recovered))
	})
}

func Secure(production bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.Writer.Header()
		header.Set("X-Content-Type-Options", "nosniff")
		header.Set("X-Frame-Options", "DENY")
		header.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		header.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		header.Set("Cache-Control", "no-store")
		if production {
			header.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, bodyLimit(c.FullPath()))
		c.Next()
	}
}

// CSRF protects cookie sessions. Writes need the custom header, which another
// site cannot send without a CORS grant, and a matching Origin when present.
func CSRF(allowedOrigin string) gin.HandlerFunc {
	return func(c *gin.Context) {
		switch c.Request.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			c.Next()
			return
		}
		origin := c.GetHeader("Origin")
		if c.GetHeader("X-Requested-With") == "" || (origin != "" && origin != allowedOrigin) {
			response.Fail(c, response.ErrForbidden)
			return
		}
		c.Next()
	}
}
