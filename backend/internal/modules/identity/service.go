package identity

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/go-webauthn/webauthn/webauthn"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/mail"
	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/ratelimit"
	"financial-system/backend/internal/platform/response"
)

const (
	hashCost     = 12
	sessionLife  = 90 * 24 * time.Hour
	renewAfter   = time.Hour
	signInTries  = 10
	addressTries = 100
	signInPeriod = 15 * time.Minute
	registerMax  = 5
	exportMax    = 10
	mailMax      = 3
)

// Product is the name in messages and authenticator apps.
const Product = "Financial System"

// Options are the parts that a server may leave out.
type Options struct {
	Mail       mail.Sender // nil: no confirmation of emails and no password reset
	WebAddress string      // where the links in messages lead
	SecretKey  []byte      // 32 bytes; empty: no two-step sign-in
}

var errCredentials = &response.Error{Status: http.StatusUnauthorized, Code: "invalid_credentials", Message: "Email or password is incorrect"}

// Hook runs inside the registration transaction, already limited to the new user.
type Hook func(ctx context.Context, tx *gorm.DB, userID string) error

// Exporter adds one module's records to the file a person can take with them.
type Exporter func(ctx context.Context, tx *gorm.DB) (any, error)

type Service struct {
	db           *gorm.DB
	unknownHash  []byte // compared when the email does not exist, so both answers take as long
	onRegistered []Hook
	exporters    map[string]Exporter
	options      Options
	vault        *vault             // nil without SecretKey
	passkeys     *webauthn.WebAuthn // nil without WebAddress

	signIns   *ratelimit.Limiter
	addresses *ratelimit.Limiter
	registers *ratelimit.Limiter
	passwords *ratelimit.Limiter
	exports   *ratelimit.Limiter
	codes     *ratelimit.Limiter
	mails     *ratelimit.Limiter
}

func NewService(db *gorm.DB, options Options) (*Service, error) {
	unknown, err := bcrypt.GenerateFromPassword([]byte(rand.Text()), hashCost)
	if err != nil {
		return nil, fmt.Errorf("prepare password check: %w", err)
	}
	s := &Service{
		db: db, unknownHash: unknown, exporters: map[string]Exporter{}, options: options,
		signIns:   ratelimit.New(signInTries, signInPeriod),
		addresses: ratelimit.New(addressTries, signInPeriod),
		registers: ratelimit.New(registerMax, time.Hour),
		passwords: ratelimit.New(signInTries, signInPeriod),
		exports:   ratelimit.New(exportMax, time.Hour),
		codes:     ratelimit.New(signInTries, signInPeriod),
		mails:     ratelimit.New(mailMax, time.Hour),
	}
	if options.WebAddress != "" {
		if s.passkeys, err = newPasskeys(options.WebAddress); err != nil {
			return nil, err
		}
	}
	if len(options.SecretKey) > 0 {
		if s.vault, err = newVault(options.SecretKey); err != nil {
			return nil, err
		}
	}
	return s, nil
}

// OnRegistered must be called before the server starts.
func (s *Service) OnRegistered(hook Hook) { s.onRegistered = append(s.onRegistered, hook) }

// OnExport must be called before the server starts.
func (s *Service) OnExport(name string, exporter Exporter) { s.exporters[name] = exporter }

// Register creates the person and signs them in. It returns the session token.
func (s *Service) Register(ctx context.Context, visit Visit, req RegisterRequest) (string, error) {
	if err := req.validate(); err != nil {
		return "", err
	}
	if !s.registers.Allow(visit.Address) {
		return "", response.ErrTooMany
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), hashCost)
	if err != nil {
		return "", fmt.Errorf("hash password: %w", err)
	}
	var token string
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		userID, err := insertUser(tx, req.Name, req.Email, string(hash))
		if errors.Is(err, errDuplicateEmail) {
			taken := response.Conflict("This email already has an account. Sign in instead.")
			taken.Fields = map[string]string{"email": taken.Message}
			return taken
		}
		if err != nil {
			return err
		}
		if token, err = s.startSession(ctx, tx, visit, userID, "registered"); err != nil {
			return err
		}
		if s.options.Mail != nil {
			if err := s.sendVerification(tx, userID, req.Email); err != nil {
				return err
			}
		}
		if err := database.AsUser(tx, userID); err != nil {
			return err
		}
		for _, hook := range s.onRegistered {
			if err := hook(ctx, tx, userID); err != nil {
				return fmt.Errorf("after registration: %w", err)
			}
		}
		return nil
	})
	return token, err
}

// SignInResult holds a session token, or the challenge of the second step.
type SignInResult struct{ Token, Challenge string }

// SignIn checks the password. With two-step sign-in on, FinishSignIn follows.
func (s *Service) SignIn(ctx context.Context, visit Visit, req SignInRequest) (result SignInResult, err error) {
	email := normalEmail(req.Email)
	key := visit.Address + "|" + email
	if !s.addresses.Allow(visit.Address) || !s.signIns.Allow(key) {
		return result, response.ErrTooMany
	}
	db := s.db.WithContext(ctx)
	userID, hash, err := credentials(db, "email", email)
	if err != nil {
		return result, err
	}
	if !s.matches(userID, hash, req.Password) {
		return result, errCredentials
	}
	s.signIns.Reset(key)

	err = db.Transaction(func(tx *gorm.DB) error {
		var twoStep bool
		if err := tx.Raw("SELECT two_step_on_at IS NOT NULL FROM users WHERE id = ?", userID).Scan(&twoStep).Error; err != nil {
			return fmt.Errorf("load two-step: %w", err)
		}
		if twoStep {
			result.Challenge, err = issue(tx, userID, purposeSignIn, signInLife)
			return err
		}
		result.Token, err = s.openSession(ctx, tx, visit, userID)
		return err
	})
	return result, err
}

// openSession replaces the session of this device with a new one.
func (s *Service) openSession(ctx context.Context, tx *gorm.DB, visit Visit, userID string) (string, error) {
	if visit.OldToken != "" {
		if err := tx.Exec("DELETE FROM sessions WHERE token_hash = ?", hashToken(visit.OldToken)).Error; err != nil {
			return "", fmt.Errorf("replace session: %w", err)
		}
	}
	if err := tx.Exec("DELETE FROM sessions WHERE user_id = ? AND expires_at <= now()", userID).Error; err != nil {
		return "", fmt.Errorf("remove old sessions: %w", err)
	}
	return s.startSession(ctx, tx, visit, userID, "signed_in")
}

// matches takes the same time whether or not the person exists.
func (s *Service) matches(userID, hash, password string) bool {
	stored := []byte(hash)
	if userID == "" {
		stored = s.unknownHash
	}
	err := bcrypt.CompareHashAndPassword(stored, []byte(password))
	return err == nil && userID != "" && len(password) <= maxPassword
}

func (s *Service) startSession(ctx context.Context, tx *gorm.DB, visit Visit, userID, action string) (string, error) {
	token := newToken()
	id, err := insertSession(tx, userID, visit, hashToken(token), time.Now().Add(sessionLife))
	if err != nil {
		return "", err
	}
	return token, audit.Record(ctx, tx, userID, action, "session", id)
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

// Authenticate finds the session of the cookie and extends it while it is used.
func (s *Service) Authenticate(r *http.Request) (middleware.Principal, error) {
	token := tokenFrom(r)
	if token == "" {
		return middleware.Principal{}, response.ErrUnauthorized
	}
	db := s.db.WithContext(r.Context())
	found, err := findSession(db, hashToken(token))
	if err != nil {
		return middleware.Principal{}, err
	}
	if found.ID == "" {
		return middleware.Principal{}, response.ErrUnauthorized
	}
	if time.Since(found.LastSeenAt) > renewAfter {
		err := db.Exec("UPDATE sessions SET last_seen_at = now(), expires_at = ? WHERE id = ?", time.Now().Add(sessionLife), found.ID).Error
		if err != nil {
			return middleware.Principal{}, fmt.Errorf("extend session: %w", err)
		}
	}
	return middleware.Principal{UserID: found.UserID, SessionID: found.ID}, nil
}

func (s *Service) SignOut(ctx context.Context, caller middleware.Principal) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("DELETE FROM sessions WHERE id = ? AND user_id = ?", caller.SessionID, caller.UserID).Error; err != nil {
			return fmt.Errorf("delete session: %w", err)
		}
		return audit.Record(ctx, tx, caller.UserID, "signed_out", "session", caller.SessionID)
	})
}

func (s *Service) Me(ctx context.Context, userID string) (user User, err error) {
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		user, err = findUser(ctx, tx)
		return err
	})
	return user, err
}

func (s *Service) Update(ctx context.Context, userID string, req UpdateRequest) (user User, err error) {
	if err := req.validate(); err != nil {
		return User{}, err
	}
	changes := map[string]any{}
	if req.Name != nil {
		changes["name"] = *req.Name
	}
	if req.DailyLimit != nil {
		changes["daily_limit"] = *req.DailyLimit
	}
	if req.EmergencyMinimum != nil {
		changes["emergency_minimum"] = *req.EmergencyMinimum
	}
	if req.SetupCompleted != nil {
		changes["setup_completed_at"] = gorm.Expr("coalesce(setup_completed_at, now())")
	}
	err = database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		if len(changes) > 0 {
			if err := tx.Table("users").Where("id = ?", userID).Updates(changes).Error; err != nil {
				return fmt.Errorf("update user: %w", err)
			}
			if err := audit.Record(ctx, tx, userID, "settings_changed", "user", userID); err != nil {
				return err
			}
		}
		user, err = findUser(ctx, tx)
		return err
	})
	return user, err
}

// confirm asks for the password again before a dangerous change.
func (s *Service) confirm(ctx context.Context, userID, password, field string) error {
	if !s.passwords.Allow(userID) {
		return response.ErrTooMany
	}
	id, hash, err := credentials(s.db.WithContext(ctx), "id", userID)
	if err != nil {
		return err
	}
	if !s.matches(id, hash, password) {
		return response.Invalid(map[string]string{field: "This password is not right"})
	}
	s.passwords.Reset(userID)
	return nil
}

// ChangePassword also signs out every other device.
func (s *Service) ChangePassword(ctx context.Context, caller middleware.Principal, req PasswordRequest) error {
	if err := req.validate(); err != nil {
		return err
	}
	if err := s.confirm(ctx, caller.UserID, req.Current, "current"); err != nil {
		return err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.New), hashCost)
	if err != nil {
		return fmt.Errorf("hash password: %w", err)
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("UPDATE users SET password_hash = ? WHERE id = ?", string(hash), caller.UserID).Error; err != nil {
			return fmt.Errorf("change password: %w", err)
		}
		if err := endOtherPins(tx, caller); err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM sessions WHERE user_id = ? AND id <> ?", caller.UserID, caller.SessionID).Error; err != nil {
			return fmt.Errorf("sign out other devices: %w", err)
		}
		return audit.Record(ctx, tx, caller.UserID, "password_changed", "user", caller.UserID)
	})
}

// Delete removes the person and, through the cascade, every row they own.
func (s *Service) Delete(ctx context.Context, userID, password string) error {
	if err := s.confirm(ctx, userID, password, "password"); err != nil {
		return err
	}
	if err := s.db.WithContext(ctx).Exec("DELETE FROM users WHERE id = ?", userID).Error; err != nil {
		return fmt.Errorf("delete user: %w", err)
	}
	return nil
}

// Export gathers everything stored about the person, except secrets.
func (s *Service) Export(ctx context.Context, userID string) (map[string]any, error) {
	if !s.exports.Allow(userID) {
		return nil, response.ErrTooMany
	}
	file := map[string]any{"exported_at": time.Now().UTC(), "amounts": "whole minor units: 1500000 is 15,000.00"}
	// A write transaction, because the export itself is recorded.
	err := database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		user, err := findUser(ctx, tx)
		if err != nil {
			return err
		}
		file["profile"] = toResponse(user)
		if err := audit.Record(ctx, tx, userID, "exported", "user", userID); err != nil {
			return err
		}
		events := []auditEvent{}
		if err := tx.Raw("SELECT action, record_type, created_at FROM audit_events ORDER BY id").Scan(&events).Error; err != nil {
			return fmt.Errorf("export history: %w", err)
		}
		file["account_history"] = events
		for name, exporter := range s.exporters {
			if file[name], err = exporter(ctx, tx); err != nil {
				return fmt.Errorf("export %s: %w", name, err)
			}
		}
		return nil
	})
	return file, err
}

// LoadSettings gives other modules the money settings, inside their own user transaction.
func LoadSettings(ctx context.Context, tx *gorm.DB) (Settings, error) {
	user, err := once.Load(tx.WithContext(ctx), "settings", func() (User, error) { return findUser(ctx, tx) })
	if err != nil {
		return Settings{}, err
	}
	return Settings{
		Name: user.Name, Currency: user.Currency, TimeZone: user.TimeZone,
		DailyLimit: user.DailyLimit, EmergencyMinimum: user.EmergencyMinimum,
	}, nil
}
