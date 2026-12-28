// Package identity owns accounts of people: sign-up, sign-in, sessions, profile and money settings.
package identity

import "time"

// User is one row of users, without the password hash.
type User struct {
	ID               string
	Name             string
	Email            string
	Currency         string
	TimeZone         string
	DailyLimit       int64
	EmergencyMinimum int64
	SetupCompletedAt *time.Time
	CreatedAt        time.Time
	EmailVerified    bool
	TwoStep          bool
}

// Settings are the money settings other modules need.
type Settings struct {
	Name             string
	Currency         string
	TimeZone         string
	DailyLimit       int64
	EmergencyMinimum int64
}

// Location is the user's own time zone, which decides where a day begins.
func (s Settings) Location() (*time.Location, error) { return time.LoadLocation(s.TimeZone) }

type session struct {
	ID         string
	UserID     string
	LastSeenAt time.Time
}

type auditEvent struct {
	Action     string    `json:"action"`
	RecordType string    `json:"record_type"`
	CreatedAt  time.Time `json:"created_at"`
}
