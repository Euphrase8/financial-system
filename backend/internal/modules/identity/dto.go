package identity

import (
	"net/mail"
	"strings"
	"time"

	"financial-system/backend/internal/platform/request"
)

const (
	minPassword = 12
	maxPassword = 72 // bcrypt reads no further
)

type RegisterRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (r *RegisterRequest) validate() error {
	fields := request.Fields{}
	r.Name = fields.Text("name", r.Name, 1, 100)
	r.Email = normalEmail(r.Email)
	if address, err := mail.ParseAddress(r.Email); err != nil || address.Address != r.Email || len(r.Email) > 254 {
		fields.Add("email", "Enter a valid email")
	}
	checkPassword(fields, "password", r.Password)
	return fields.Err()
}

type SignInRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// UpdateRequest changes only the fields that are present.
type UpdateRequest struct {
	Name             *string `json:"name"`
	DailyLimit       *int64  `json:"daily_limit"`
	EmergencyMinimum *int64  `json:"emergency_minimum"`
	SetupCompleted   *bool   `json:"setup_completed"`
}

func (r *UpdateRequest) validate() error {
	fields := request.Fields{}
	if r.Name != nil {
		*r.Name = fields.Text("name", *r.Name, 1, 100)
	}
	if r.DailyLimit != nil {
		fields.NotNegative("daily_limit", *r.DailyLimit)
	}
	if r.EmergencyMinimum != nil {
		fields.NotNegative("emergency_minimum", *r.EmergencyMinimum)
	}
	if r.SetupCompleted != nil && !*r.SetupCompleted {
		fields.Add("setup_completed", "Setup can only be finished")
	}
	return fields.Err()
}

type PasswordRequest struct {
	Current string `json:"current"`
	New     string `json:"new"`
}

func (r PasswordRequest) validate() error {
	fields := request.Fields{}
	checkPassword(fields, "new", r.New)
	return fields.Err()
}

// DeleteRequest asks for the password again.
type DeleteRequest struct {
	Password string `json:"password"`
}

type UserResponse struct {
	ID               string     `json:"id"`
	Name             string     `json:"name"`
	Email            string     `json:"email"`
	Currency         string     `json:"currency"`
	TimeZone         string     `json:"time_zone"`
	DailyLimit       int64      `json:"daily_limit"`
	EmergencyMinimum int64      `json:"emergency_minimum"`
	SetupCompletedAt *time.Time `json:"setup_completed_at"`
	CreatedAt        time.Time  `json:"created_at"`
	EmailVerified    bool       `json:"email_verified"`
	TwoStep          bool       `json:"two_step"`
}

func toResponse(user User) UserResponse { return UserResponse(user) }

func normalEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

func checkPassword(fields request.Fields, name, password string) {
	switch {
	case len(password) < minPassword:
		fields.Add(name, "Use at least 12 characters")
	case len(password) > maxPassword:
		fields.Add(name, "Use at most 72 characters")
	case strings.ContainsRune(password, 0):
		fields.Add(name, "Remove the special characters")
	}
}
