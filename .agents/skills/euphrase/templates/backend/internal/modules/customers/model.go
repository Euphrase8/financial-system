// Package customers is the reference module: copy its shape for new domains.
package customers

import "time"

const (
	PermissionView   = "customers:view"
	PermissionCreate = "customers:create"
)

// Customer maps the table and never leaves this module; see Response.
type Customer struct {
	ID             string `gorm:"primaryKey;default:gen_random_uuid()"`
	OrganizationID string
	Name           string
	Email          string
	Status         string `gorm:"default:active"`
	CreatedAt      time.Time
}
