package identity

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"time"

	"gorm.io/gorm"
)

const (
	purposeReset    = "reset"
	purposeEmail    = "verify_email"
	purposeSignIn   = "sign_in"
	purposeRecovery = "recovery"

	resetLife  = 30 * time.Minute
	emailLife  = 24 * time.Hour
	signInLife = 10 * time.Minute
	codeTries  = 5
)

func newToken() string {
	secret := make([]byte, 32)
	_, _ = rand.Read(secret) // never fails; the runtime stops the process instead
	return base64.RawURLEncoding.EncodeToString(secret)
}

// issue makes the only token of its purpose. Earlier ones stop working.
func issue(tx *gorm.DB, userID, purpose string, life time.Duration) (string, error) {
	token := newToken()
	if err := tx.Exec("DELETE FROM one_time_codes WHERE user_id = ? AND purpose = ?", userID, purpose).Error; err != nil {
		return "", fmt.Errorf("remove old codes: %w", err)
	}
	err := tx.Exec("INSERT INTO one_time_codes (user_id, purpose, token_hash, expires_at) VALUES (?, ?, ?, ?)", userID, purpose, hashToken(token), time.Now().Add(life)).Error
	if err != nil {
		return "", fmt.Errorf("store code: %w", err)
	}
	return token, nil
}

// use takes a token out of the store and tells whose it was. Two requests cannot both take it.
func use(tx *gorm.DB, token, purpose string) (userID string, err error) {
	err = tx.Raw("DELETE FROM one_time_codes WHERE token_hash = ? AND purpose = ? AND expires_at > now() RETURNING user_id", hashToken(token), purpose).Scan(&userID).Error
	if err != nil {
		return "", fmt.Errorf("use code: %w", err)
	}
	return userID, nil
}
