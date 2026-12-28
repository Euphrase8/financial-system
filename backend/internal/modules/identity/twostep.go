package identity

import (
	"context"
	"crypto/rand"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/response"
)

const recoveryCount = 10

var errCode = response.Invalid(map[string]string{"code": "This code is not right. Try the newest one."})

type TwoStepStart struct {
	Secret string `json:"secret"`
	Link   string `json:"link"`
}

// StartTwoStep makes a secret for the authenticator app. Sign-in stays as it is until a code confirms it.
func (s *Service) StartTwoStep(ctx context.Context, userID, password string) (start TwoStepStart, err error) {
	if s.vault == nil {
		return start, response.Conflict("Two-step sign-in is not set up on this server")
	}
	if err := s.confirm(ctx, userID, password, "password"); err != nil {
		return start, err
	}
	secret := newSecret()
	var email string
	err = s.db.WithContext(ctx).Raw("UPDATE users SET two_step_secret = ?, two_step_counter = 0 WHERE id = ? AND two_step_on_at IS NULL RETURNING email", s.vault.seal(secret, userID), userID).Scan(&email).Error
	if err != nil {
		return start, fmt.Errorf("start two-step: %w", err)
	}
	if email == "" {
		return start, response.Conflict("Two-step sign-in is already on")
	}
	return TwoStepStart{Secret: base32Text.EncodeToString(secret), Link: authenticatorLink(Product, email, secret)}, nil
}

// checkCode uses up a code of the authenticator app. The same code never works twice.
func (s *Service) checkCode(tx *gorm.DB, userID, code string) (bool, error) {
	if s.vault == nil {
		return false, fmt.Errorf("two-step sign-in needs SECRET_KEY")
	}
	var sealed []byte
	if err := tx.Raw("SELECT two_step_secret FROM users WHERE id = ?", userID).Row().Scan(&sealed); err != nil {
		return false, fmt.Errorf("load two-step: %w", err)
	}
	if sealed == nil {
		return false, nil
	}
	secret, err := s.vault.open(sealed, userID)
	if err != nil {
		return false, err
	}
	counter, ok := matchCode(secret, code, time.Now())
	if !ok {
		return false, nil
	}
	used := tx.Exec("UPDATE users SET two_step_counter = ? WHERE id = ? AND two_step_counter < ?", counter, userID, counter)
	if used.Error != nil {
		return false, fmt.Errorf("use code: %w", used.Error)
	}
	return used.RowsAffected == 1, nil
}

// ConfirmTwoStep turns it on and gives the recovery codes, which are shown only now.
func (s *Service) ConfirmTwoStep(ctx context.Context, caller middleware.Principal, code string) (codes []string, err error) {
	if s.vault == nil {
		return nil, response.Conflict("Two-step sign-in is not set up on this server")
	}
	if !s.codes.Allow(caller.UserID) {
		return nil, response.ErrTooMany
	}
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		ok, err := s.checkCode(tx, caller.UserID, code)
		if err != nil {
			return err
		}
		if !ok {
			return errCode
		}
		on := tx.Exec("UPDATE users SET two_step_on_at = now() WHERE id = ? AND two_step_on_at IS NULL", caller.UserID)
		if on.Error != nil {
			return fmt.Errorf("turn on two-step: %w", on.Error)
		}
		if on.RowsAffected == 0 {
			return response.Conflict("Two-step sign-in is already on")
		}
		if codes, err = newRecoveryCodes(tx, caller.UserID); err != nil {
			return err
		}
		// Other devices signed in with the password alone.
		if err := endOtherPins(tx, caller); err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM sessions WHERE user_id = ? AND id <> ?", caller.UserID, caller.SessionID).Error; err != nil {
			return fmt.Errorf("sign out other devices: %w", err)
		}
		return audit.Record(ctx, tx, caller.UserID, "two_step_on", "user", caller.UserID)
	})
	if err != nil {
		return nil, err
	}
	s.codes.Reset(caller.UserID)
	return codes, nil
}

func newRecoveryCodes(tx *gorm.DB, userID string) ([]string, error) {
	if err := tx.Exec("DELETE FROM one_time_codes WHERE user_id = ? AND purpose = ?", userID, purposeRecovery).Error; err != nil {
		return nil, fmt.Errorf("remove recovery codes: %w", err)
	}
	codes := make([]string, recoveryCount)
	for i := range codes {
		text := strings.ToLower(rand.Text()[:12]) // 60 bits
		codes[i] = text[:4] + "-" + text[4:8] + "-" + text[8:]
		if err := tx.Exec("INSERT INTO one_time_codes (user_id, purpose, token_hash) VALUES (?, ?, ?)", userID, purposeRecovery, recoveryHash(userID, codes[i])).Error; err != nil {
			return nil, fmt.Errorf("store recovery code: %w", err)
		}
	}
	return codes, nil
}

func recoveryHash(userID, code string) []byte {
	plain := strings.NewReplacer("-", "", " ", "").Replace(strings.ToLower(code))
	return hashToken(userID + "|" + plain)
}

func (s *Service) StopTwoStep(ctx context.Context, userID, password string) error {
	if err := s.confirm(ctx, userID, password, "password"); err != nil {
		return err
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("UPDATE users SET two_step_on_at = NULL, two_step_secret = NULL, two_step_counter = 0 WHERE id = ?", userID).Error; err != nil {
			return fmt.Errorf("turn off two-step: %w", err)
		}
		if err := tx.Exec("DELETE FROM one_time_codes WHERE user_id = ? AND purpose IN (?, ?)", userID, purposeRecovery, purposeSignIn).Error; err != nil {
			return fmt.Errorf("remove codes: %w", err)
		}
		return audit.Record(ctx, tx, userID, "two_step_off", "user", userID)
	})
}

type VerifyRequest struct {
	Challenge string `json:"challenge"`
	Code      string `json:"code"` // six digits, or a recovery code
}

var errChallenge = &response.Error{Status: 401, Code: "sign_in_again", Message: "This took too long. Sign in again."}

// FinishSignIn is the second step. A wrong code leaves the challenge, for five tries.
func (s *Service) FinishSignIn(ctx context.Context, visit Visit, req VerifyRequest) (token string, err error) {
	if !s.addresses.Allow(visit.Address) {
		return "", response.ErrTooMany
	}
	var refused error
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var userID string
		err := tx.Raw("UPDATE one_time_codes SET tries = tries + 1 WHERE token_hash = ? AND purpose = ? AND expires_at > now() AND tries < ? RETURNING user_id",
			hashToken(req.Challenge), purposeSignIn, codeTries).Scan(&userID).Error
		if err != nil {
			return fmt.Errorf("find sign-in: %w", err)
		}
		if userID == "" {
			refused = errChallenge
			return nil
		}
		if !s.codes.Allow(userID) {
			refused = response.ErrTooMany
			return nil
		}
		var ok bool
		if code := strings.TrimSpace(req.Code); len(code) == 6 {
			ok, err = s.checkCode(tx, userID, code)
		} else {
			used := tx.Exec("DELETE FROM one_time_codes WHERE token_hash = ? AND user_id = ? AND purpose = ?", recoveryHash(userID, code), userID, purposeRecovery)
			ok, err = used.RowsAffected == 1, used.Error
		}
		if err != nil {
			return err
		}
		if !ok {
			refused = errCode // the try that was counted must stay
			return nil
		}
		s.codes.Reset(userID)
		if _, err := use(tx, req.Challenge, purposeSignIn); err != nil {
			return err
		}
		token, err = s.openSession(ctx, tx, visit, userID)
		return err
	})
	if err == nil {
		err = refused
	}
	return token, err
}
