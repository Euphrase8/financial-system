package identity

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/mail"
	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

var errLink = response.Conflict("This link does not work any more. Ask for a new one.")

// deliver sends beside the request, so the time of an answer never tells whether the email exists.
func (s *Service) deliver(message mail.Message) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		if err := s.options.Mail.Send(ctx, message); err != nil {
			slog.Error("mail not sent", "error", err)
		}
	}()
}

func (s *Service) link(path, token string) string {
	return s.options.WebAddress + path + "#token=" + token
}

// sendVerification needs Mail. The token is stored before the message leaves.
func (s *Service) sendVerification(tx *gorm.DB, userID, email string) error {
	token, err := issue(tx, userID, purposeEmail, emailLife)
	if err != nil {
		return err
	}
	s.deliver(mail.Message{
		To: email, Subject: "Confirm your email",
		Text: "Open this link to confirm your email for " + Product + ". It works once, for 24 hours.\n\n" + s.link("/auth/verify-email", token) + "\n\nIf you did not make an account, leave this message.",
	})
	return nil
}

// AskVerification sends the link again.
func (s *Service) AskVerification(ctx context.Context, userID string) error {
	if s.options.Mail == nil {
		return response.Conflict("Email is not set up on this server")
	}
	if !s.mails.Allow("verify|" + userID) {
		return response.ErrTooMany
	}
	var user struct {
		Email           string
		EmailVerifiedAt *time.Time
	}
	db := s.db.WithContext(ctx)
	if err := db.Raw("SELECT email, email_verified_at FROM users WHERE id = ?", userID).Scan(&user).Error; err != nil {
		return fmt.Errorf("load email: %w", err)
	}
	if user.EmailVerifiedAt != nil {
		return nil
	}
	return s.sendVerification(db, userID, user.Email)
}

func (s *Service) VerifyEmail(ctx context.Context, address, token string) error {
	if !s.addresses.Allow(address) {
		return response.ErrTooMany
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		userID, err := use(tx, token, purposeEmail)
		if err != nil {
			return err
		}
		if userID == "" {
			return errLink
		}
		if err := tx.Exec("UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = ?", userID).Error; err != nil {
			return fmt.Errorf("verify email: %w", err)
		}
		return audit.Record(ctx, tx, userID, "email_verified", "user", userID)
	})
}

// AskReset answers the same whether or not the email has an account.
func (s *Service) AskReset(ctx context.Context, address, email string) error {
	if s.options.Mail == nil {
		return response.Conflict("Email is not set up on this server")
	}
	if !s.addresses.Allow(address) {
		return response.ErrTooMany
	}
	email = normalEmail(email)
	if !s.mails.Allow("reset|" + email) {
		return nil // saying so would tell that somebody asked before
	}
	db := s.db.WithContext(ctx)
	userID, _, err := credentials(db, "email", email)
	if err != nil || userID == "" {
		return err
	}
	return db.Transaction(func(tx *gorm.DB) error {
		token, err := issue(tx, userID, purposeReset, resetLife)
		if err != nil {
			return err
		}
		if err := audit.Record(ctx, tx, userID, "reset_asked", "user", userID); err != nil {
			return err
		}
		s.deliver(mail.Message{
			To: email, Subject: "Choose a new password",
			Text: "Open this link to choose a new password for " + Product + ". It works once, for 30 minutes.\n\n" + s.link("/auth/reset-password", token) + "\n\nIf you did not ask for it, leave this message. Your password stays the same.",
		})
		return nil
	})
}

type ResetRequest struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

// Reset also signs out every device and removes the passkeys and PINs, which somebody else may have added.
// Two-step sign-in stays on.
func (s *Service) Reset(ctx context.Context, address string, req ResetRequest) error {
	fields := request.Fields{}
	checkPassword(fields, "password", req.Password)
	if err := fields.Err(); err != nil {
		return err
	}
	if !s.addresses.Allow(address) {
		return response.ErrTooMany
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), hashCost)
	if err != nil {
		return fmt.Errorf("hash password: %w", err)
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		userID, err := use(tx, req.Token, purposeReset)
		if err != nil {
			return err
		}
		if userID == "" {
			return errLink
		}
		// The link came by email, so the address is confirmed as well.
		if err := tx.Exec("UPDATE users SET password_hash = ?, email_verified_at = coalesce(email_verified_at, now()) WHERE id = ?", string(hash), userID).Error; err != nil {
			return fmt.Errorf("reset password: %w", err)
		}
		if err := tx.Exec("DELETE FROM sessions WHERE user_id = ?", userID).Error; err != nil {
			return fmt.Errorf("sign out devices: %w", err)
		}
		if err := tx.Exec("DELETE FROM one_time_codes WHERE user_id = ? AND purpose = ?", userID, purposeSignIn).Error; err != nil {
			return fmt.Errorf("remove open sign-ins: %w", err)
		}
		if err := tx.Exec("DELETE FROM passkeys WHERE user_id = ?", userID).Error; err != nil {
			return fmt.Errorf("remove passkeys: %w", err)
		}
		if err := tx.Exec("DELETE FROM device_pins WHERE user_id = ?", userID).Error; err != nil {
			return fmt.Errorf("remove pins: %w", err)
		}
		return audit.Record(ctx, tx, userID, "password_reset", "user", userID)
	})
}

// DeviceResponse is one place where the person is signed in.
type DeviceResponse struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	Current    bool      `json:"current"`
	SignedInAt time.Time `json:"signed_in_at"`
	LastSeenAt time.Time `json:"last_seen_at"`
}

func (s *Service) Devices(ctx context.Context, caller middleware.Principal) ([]DeviceResponse, error) {
	list := []DeviceResponse{}
	err := s.db.WithContext(ctx).Raw(`SELECT id, device AS name, id = ? AS current, created_at AS signed_in_at, last_seen_at
		FROM sessions WHERE user_id = ? AND expires_at > now() ORDER BY id = ? DESC, last_seen_at DESC`, caller.SessionID, caller.UserID, caller.SessionID).Scan(&list).Error
	if err != nil {
		return nil, fmt.Errorf("list devices: %w", err)
	}
	return list, nil
}

func (s *Service) SignOutDevice(ctx context.Context, userID, id string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Its PIN would sign it in again.
		if err := tx.Exec("DELETE FROM device_pins WHERE id = (SELECT device_pin_id FROM sessions WHERE id = ? AND user_id = ?)", id, userID).Error; err != nil {
			return fmt.Errorf("remove pin of device: %w", err)
		}
		result := tx.Exec("DELETE FROM sessions WHERE id = ? AND user_id = ?", id, userID)
		if result.Error != nil {
			return fmt.Errorf("sign out device: %w", result.Error)
		}
		if result.RowsAffected == 0 {
			return response.ErrNotFound
		}
		return audit.Record(ctx, tx, userID, "device_signed_out", "session", id)
	})
}
