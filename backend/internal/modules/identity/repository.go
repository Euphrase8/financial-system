package identity

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/response"
)

var errDuplicateEmail = errors.New("identity: email is taken")

const userColumns = "id, name, email, currency, time_zone, daily_limit, emergency_minimum, setup_completed_at, created_at, email_verified_at IS NOT NULL AS email_verified, two_step_on_at IS NOT NULL AS two_step"

func insertUser(tx *gorm.DB, name, email, hash string) (string, error) {
	var id string
	err := tx.Raw(`INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?) RETURNING id`, name, email, hash).Scan(&id).Error
	if database.IsDuplicate(err) {
		return "", errDuplicateEmail
	}
	if err != nil {
		return "", fmt.Errorf("insert user: %w", err)
	}
	return id, nil
}

// credentials returns empty text when nobody has this email.
func credentials(tx *gorm.DB, column, value string) (id, hash string, err error) {
	var row struct{ ID, PasswordHash string }
	query := "SELECT id, password_hash FROM users WHERE id = ?"
	if column == "email" {
		query = "SELECT id, password_hash FROM users WHERE email = ?"
	}
	if err := tx.Raw(query, value).Scan(&row).Error; err != nil {
		return "", "", fmt.Errorf("load credentials: %w", err)
	}
	return row.ID, row.PasswordHash, nil
}

func insertSession(tx *gorm.DB, userID string, visit Visit, tokenHash []byte, expires time.Time) (string, error) {
	var id string
	err := tx.Raw(`INSERT INTO sessions (user_id, device, token_hash, expires_at, device_pin_id)
		VALUES (?, ?, ?, ?, (SELECT id FROM device_pins WHERE token_hash = ? AND user_id = ?)) RETURNING id`,
		userID, visit.Device, tokenHash, expires, hashToken(visit.PinToken), userID).Scan(&id).Error
	if err != nil {
		return "", fmt.Errorf("insert session: %w", err)
	}
	return id, nil
}

func findSession(tx *gorm.DB, tokenHash []byte) (session, error) {
	var found session
	err := tx.Raw(`SELECT id, user_id, last_seen_at FROM sessions WHERE token_hash = ? AND expires_at > now()`, tokenHash).Scan(&found).Error
	if err != nil {
		return session{}, fmt.Errorf("find session: %w", err)
	}
	return found, nil
}

func findUser(ctx context.Context, tx *gorm.DB) (User, error) {
	var user User
	// Row-level security leaves only the signed-in user.
	if err := tx.WithContext(ctx).Raw("SELECT " + userColumns + " FROM users").Scan(&user).Error; err != nil {
		return User{}, fmt.Errorf("load user: %w", err)
	}
	if user.ID == "" {
		return User{}, response.ErrUnauthorized
	}
	return user, nil
}
