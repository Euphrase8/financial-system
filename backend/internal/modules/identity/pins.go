package identity

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const (
	pinLength = 4
	pinTries  = 5
	pinLife   = 400 * 24 * time.Hour // the longest that browsers keep a cookie
)

// errNoPin has its own code: the device then goes back to the password.
func errNoPin(message string) error {
	refused := response.Conflict(message)
	refused.Code = "pin_removed"
	return refused
}

type PinRequest struct {
	Password string `json:"password"`
	Pin      string `json:"pin"`
}

type pinOnlyRequest struct {
	Pin string `json:"pin"`
}

func checkPin(pin string) error {
	fields := request.Fields{}
	switch {
	case len(pin) != pinLength || strings.Trim(pin, "0123456789") != "":
		fields.Add("pin", "Use 4 digits")
	case strings.Count(pin, pin[:1]) == pinLength || strings.Contains("01234567890", pin) || strings.Contains("09876543210", pin):
		fields.Add("pin", "This PIN is too easy to guess")
	}
	return fields.Err()
}

// mix makes the PIN useless without the secret of the device, which has 256 random bits.
func mix(token, pin string) []byte {
	mac := hmac.New(sha256.New, []byte(token))
	mac.Write([]byte(pin))
	return mac.Sum(nil)
}

// SetPin gives this device a PIN and returns the new secret of the device. An earlier PIN of the device ends.
func (s *Service) SetPin(ctx context.Context, caller middleware.Principal, visit Visit, req PinRequest) (string, error) {
	if err := checkPin(req.Pin); err != nil {
		return "", err
	}
	if err := s.confirm(ctx, caller.UserID, req.Password, "password"); err != nil {
		return "", err
	}
	token := newToken()
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("DELETE FROM device_pins WHERE token_hash = ? OR id = (SELECT device_pin_id FROM sessions WHERE id = ?)", hashToken(visit.PinToken), caller.SessionID).Error; err != nil {
			return fmt.Errorf("replace pin: %w", err)
		}
		var id string
		if err := tx.Raw("INSERT INTO device_pins (user_id, token_hash, pin_check, name) VALUES (?, ?, ?, ?) RETURNING id", caller.UserID, hashToken(token), mix(token, req.Pin), visit.Device).Scan(&id).Error; err != nil {
			return fmt.Errorf("store pin: %w", err)
		}
		if err := tx.Exec("UPDATE sessions SET device_pin_id = ? WHERE id = ?", id, caller.SessionID).Error; err != nil {
			return fmt.Errorf("connect pin: %w", err)
		}
		return audit.Record(ctx, tx, caller.UserID, "pin_set", "device_pin", id)
	})
	return token, err
}

// OpenWithPin signs in with the secret of the device and the PIN together.
func (s *Service) OpenWithPin(ctx context.Context, visit Visit, pin string) (token string, err error) {
	if !s.addresses.Allow(visit.Address) {
		return "", response.ErrTooMany
	}
	db := s.db.WithContext(ctx)
	var found struct {
		ID, UserID string
		PinCheck   []byte
		Failed     int
	}
	// The try is counted before the PIN is compared, so many requests at once get no extra tries.
	err = db.Raw("UPDATE device_pins SET failed = failed + 1 WHERE token_hash = ? AND failed < ? RETURNING id, user_id, pin_check, failed", hashToken(visit.PinToken), pinTries).Scan(&found).Error
	if err != nil {
		return "", fmt.Errorf("find pin: %w", err)
	}
	if visit.PinToken == "" || found.ID == "" {
		return "", errNoPin("Sign in with your password. Then you can choose a new PIN.")
	}
	if !hmac.Equal(found.PinCheck, mix(visit.PinToken, pin)) {
		if left := pinTries - found.Failed; left > 0 {
			tries := " tries left"
			if left == 1 {
				tries = " try left"
			}
			return "", response.Invalid(map[string]string{"pin": "Wrong PIN. " + strconv.Itoa(left) + tries})
		}
		if err := s.endPin(ctx, found.UserID, found.ID, "pin_blocked"); err != nil && !errors.Is(err, response.ErrNotFound) {
			return "", err
		}
		return "", errNoPin("Too many wrong PINs. Sign in with your password.")
	}
	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("UPDATE device_pins SET failed = 0, last_used_at = now() WHERE id = ?", found.ID).Error; err != nil {
			return fmt.Errorf("update pin: %w", err)
		}
		token, err = s.openSession(ctx, tx, visit, found.UserID)
		return err
	})
	return token, err
}

func (s *Service) endPin(ctx context.Context, userID, id, action string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		result := tx.Exec("DELETE FROM device_pins WHERE id = ? AND user_id = ?", id, userID)
		if result.Error != nil {
			return fmt.Errorf("remove pin: %w", result.Error)
		}
		if result.RowsAffected == 0 {
			return response.ErrNotFound
		}
		return audit.Record(ctx, tx, userID, action, "device_pin", id)
	})
}

func (s *Service) RemovePin(ctx context.Context, userID, id string) error {
	return s.endPin(ctx, userID, id, "pin_removed")
}

// ForgetPin serves "Forgot PIN" and "Not me". Whoever holds the device may end its PIN.
func (s *Service) ForgetPin(ctx context.Context, visit Visit) error {
	if err := s.db.WithContext(ctx).Exec("DELETE FROM device_pins WHERE token_hash = ?", hashToken(visit.PinToken)).Error; err != nil {
		return fmt.Errorf("forget pin: %w", err)
	}
	return nil
}

// endOtherPins follows a change of the password or of the sign-in steps.
func endOtherPins(tx *gorm.DB, caller middleware.Principal) error {
	err := tx.Exec("DELETE FROM device_pins WHERE user_id = ? AND id IS DISTINCT FROM (SELECT device_pin_id FROM sessions WHERE id = ?)", caller.UserID, caller.SessionID).Error
	if err != nil {
		return fmt.Errorf("remove other pins: %w", err)
	}
	return nil
}

type PinResponse struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Current    bool       `json:"current"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
}

func (s *Service) Pins(ctx context.Context, userID, pinToken string) ([]PinResponse, error) {
	list := []PinResponse{}
	err := s.db.WithContext(ctx).Raw("SELECT id, name, token_hash = ? AS current, created_at, last_used_at FROM device_pins WHERE user_id = ? ORDER BY created_at DESC", hashToken(pinToken), userID).Scan(&list).Error
	if err != nil {
		return nil, fmt.Errorf("list pins: %w", err)
	}
	return list, nil
}
