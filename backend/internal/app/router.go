// Package app connects the modules to each other and to HTTP.
package app

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"financial-system/backend/internal/modules/capture"
	"financial-system/backend/internal/modules/dashboard"
	"financial-system/backend/internal/modules/forecast"
	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/modules/statements"
	"financial-system/backend/internal/modules/wealth"
	"financial-system/backend/internal/platform/config"
	"financial-system/backend/internal/platform/mail"
	"financial-system/backend/internal/platform/middleware"
)

func New(cfg config.Config, db *gorm.DB) (http.Handler, error) { return NewAt(cfg, db, time.Now) }

// NewAt lets a test choose what time it is.
func NewAt(cfg config.Config, db *gorm.DB, now func() time.Time) (http.Handler, error) {
	return build(cfg, db, now, senderFor(cfg))
}

// NewWith gives a test the messages that would be sent.
func NewWith(cfg config.Config, db *gorm.DB, now func() time.Time, sender mail.Sender) (*gin.Engine, error) {
	return build(cfg, db, now, sender)
}

func senderFor(cfg config.Config) mail.Sender {
	switch {
	case cfg.Mail.Server != "":
		return mail.SMTP{Server: cfg.Mail.Server, User: cfg.Mail.User, Password: cfg.Mail.Password, From: cfg.Mail.From}
	case cfg.Env == "development":
		return mail.Folder("tmp/mail")
	}
	return nil
}

func build(cfg config.Config, db *gorm.DB, now func() time.Time, sender mail.Sender) (*gin.Engine, error) {
	if cfg.Production() {
		gin.SetMode(gin.ReleaseMode)
	}
	router := gin.New()
	if err := router.SetTrustedProxies(cfg.TrustedProxy); err != nil {
		return nil, fmt.Errorf("trust proxy: %w", err)
	}
	router.Use(middleware.RequestID(), middleware.Log(), middleware.Recover(), middleware.Secure(cfg.Production()))

	router.GET("/healthz", func(c *gin.Context) { c.Status(http.StatusOK) })
	router.GET("/readyz", ready(db))

	people, err := identity.NewService(db, identity.Options{Mail: sender, WebAddress: cfg.AllowedOrigin, SecretKey: cfg.SecretKey})
	if err != nil {
		return nil, err
	}

	money := ledger.NewService(db)
	people.OnRegistered(money.AddStartingCategories)
	people.OnExport("ledger", money.Export)
	plans := planning.NewService(db, money)
	people.OnExport("planning", plans.Export)
	belongings := wealth.NewService(db, money, plans)
	people.OnExport("wealth", belongings.Export)
	future := forecast.NewService(db, money, plans, belongings)
	people.OnExport("forecast", future.Export)
	home := dashboard.NewService(db, money, plans, belongings, future)
	messages := capture.NewService(db, money, belongings)
	people.OnExport("capture", messages.Export)
	papers := statements.NewService(db, money, belongings)
	for _, service := range []interface{ UseClock(func() time.Time) }{money, plans, belongings, future, messages, papers, home} {
		service.UseClock(now)
	}

	public := router.Group("/api/v1", middleware.CSRF(cfg.AllowedOrigin))
	private := public.Group("", middleware.RequireAuth(people))
	identity.NewHandler(people, cfg.Production()).Register(public, private)
	ledger.NewHandler(money).Register(private)
	planning.NewHandler(plans).Register(private)
	wealth.NewHandler(belongings).Register(private)
	forecast.NewHandler(future).Register(private)
	dashboard.NewHandler(home).Register(private)
	capture.Register(private, messages)
	statements.NewHandler(papers).Register(private)
	return router, nil
}

func ready(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()
		pool, err := db.DB()
		if err != nil || pool.PingContext(ctx) != nil {
			c.Status(http.StatusServiceUnavailable)
			return
		}
		c.Status(http.StatusOK)
	}
}
