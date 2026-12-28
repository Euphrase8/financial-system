package identity

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
	"gorm.io/gorm"

	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/response"
)

const (
	questionLife = 5 * time.Minute
	maxPasskeys  = 10
)

var errPasskey = &response.Error{Status: http.StatusUnauthorized, Code: "passkey_refused", Message: "This passkey was not accepted. Sign in with your password."}

// errNewPasskey is not a 401, because the person stays signed in.
var errNewPasskey = response.Conflict("This passkey was not accepted. Try again.")

func newPasskeys(address string) (*webauthn.WebAuthn, error) {
	web, err := url.Parse(address)
	if err != nil || web.Hostname() == "" {
		return nil, fmt.Errorf("passkeys need the web address, got %q", address)
	}
	return webauthn.New(&webauthn.Config{
		RPID: web.Hostname(), RPDisplayName: Product, RPOrigins: []string{address},
		// Browsers may add facts that nobody asked for. None of them is used.
		ExtensionsUnsolicitedOutputPolicy: protocol.UnsolicitedOutputPolicyIgnore,
	})
}

// keyOwner is a person as the passkey library sees them.
type keyOwner struct {
	id, email, name string
	keys            []webauthn.Credential
}

func (o keyOwner) WebAuthnID() []byte                         { return []byte(o.id) }
func (o keyOwner) WebAuthnName() string                       { return o.email }
func (o keyOwner) WebAuthnDisplayName() string                { return o.name }
func (o keyOwner) WebAuthnCredentials() []webauthn.Credential { return o.keys }

func loadOwner(tx *gorm.DB, userID string) (keyOwner, error) {
	var user struct{ ID, Email, Name string }
	if err := tx.Raw("SELECT id, email, name FROM users WHERE id::text = ?", userID).Scan(&user).Error; err != nil {
		return keyOwner{}, fmt.Errorf("load passkey owner: %w", err)
	}
	if user.ID == "" {
		return keyOwner{}, errPasskey
	}
	var stored []string
	if err := tx.Raw("SELECT credential FROM passkeys WHERE user_id = ?", user.ID).Scan(&stored).Error; err != nil {
		return keyOwner{}, fmt.Errorf("load passkeys: %w", err)
	}
	owner := keyOwner{id: user.ID, email: user.Email, name: user.Name}
	for _, text := range stored {
		var key webauthn.Credential
		if err := json.Unmarshal([]byte(text), &key); err != nil {
			return keyOwner{}, fmt.Errorf("read passkey: %w", err)
		}
		owner.keys = append(owner.keys, key)
	}
	return owner, nil
}

// PasskeyQuestion goes to the browser, which asks the device to sign it.
type PasskeyQuestion struct {
	Question string `json:"question"`
	Options  any    `json:"options"`
}

type PasskeyAnswer struct {
	Question   string          `json:"question"`
	Credential json.RawMessage `json:"credential"`
}

func ask(tx *gorm.DB, userID *string, session *webauthn.SessionData, options any) (PasskeyQuestion, error) {
	data, err := json.Marshal(session)
	if err != nil {
		return PasskeyQuestion{}, fmt.Errorf("write passkey question: %w", err)
	}
	if err := tx.Exec("DELETE FROM passkey_questions WHERE expires_at <= now()").Error; err != nil {
		return PasskeyQuestion{}, fmt.Errorf("remove old questions: %w", err)
	}
	token := newToken()
	err = tx.Exec("INSERT INTO passkey_questions (user_id, token_hash, data, expires_at) VALUES (?, ?, ?, ?)", userID, hashToken(token), string(data), time.Now().Add(questionLife)).Error
	if err != nil {
		return PasskeyQuestion{}, fmt.Errorf("store passkey question: %w", err)
	}
	return PasskeyQuestion{Question: token, Options: options}, nil
}

// answered takes the question away, whatever the answer turns out to be.
func (s *Service) answered(ctx context.Context, token string, userID *string) (session webauthn.SessionData, err error) {
	var data string
	err = s.db.WithContext(ctx).Raw("DELETE FROM passkey_questions WHERE token_hash = ? AND user_id IS NOT DISTINCT FROM ? AND expires_at > now() RETURNING data", hashToken(token), userID).Scan(&data).Error
	if err != nil {
		return session, fmt.Errorf("find passkey question: %w", err)
	}
	if data == "" {
		return session, errPasskey
	}
	if err := json.Unmarshal([]byte(data), &session); err != nil {
		return session, fmt.Errorf("read passkey question: %w", err)
	}
	return session, nil
}

// StartPasskey asks for the password, because a new key opens the account.
func (s *Service) StartPasskey(ctx context.Context, userID, password string) (question PasskeyQuestion, err error) {
	if err := s.confirm(ctx, userID, password, "password"); err != nil {
		return question, err
	}
	db := s.db.WithContext(ctx)
	owner, err := loadOwner(db, userID)
	if err != nil {
		return question, err
	}
	if len(owner.keys) >= maxPasskeys {
		return question, response.Conflict("You have ten passkeys. Remove one first.")
	}
	options, session, err := s.passkeys.BeginRegistration(owner,
		webauthn.WithExclusions(webauthn.Credentials(owner.keys).CredentialDescriptors()),
		webauthn.WithAuthenticatorSelection(protocol.AuthenticatorSelection{
			ResidentKey: protocol.ResidentKeyRequirementRequired, UserVerification: protocol.VerificationRequired,
		}))
	if err != nil {
		return question, fmt.Errorf("start passkey: %w", err)
	}
	return ask(db, &userID, session, options.Response)
}

func (s *Service) FinishPasskey(ctx context.Context, userID, device string, answer PasskeyAnswer) error {
	session, err := s.answered(ctx, answer.Question, &userID)
	if errors.Is(err, errPasskey) {
		return errNewPasskey
	}
	if err != nil {
		return err
	}
	parsed, err := protocol.ParseCredentialCreationResponseBytes(answer.Credential)
	if err != nil {
		return errNewPasskey
	}
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		owner, err := loadOwner(tx, userID)
		if err != nil {
			return err
		}
		key, err := s.passkeys.CreateCredential(owner, session, parsed)
		if err != nil {
			return errNewPasskey
		}
		record, err := json.Marshal(key)
		if err != nil {
			return fmt.Errorf("write passkey: %w", err)
		}
		var id string
		err = tx.Raw("INSERT INTO passkeys (user_id, credential_id, credential, name) VALUES (?, ?, ?, ?) ON CONFLICT (credential_id) DO NOTHING RETURNING id", userID, key.ID, string(record), device).Scan(&id).Error
		if err != nil {
			return fmt.Errorf("store passkey: %w", err)
		}
		if id == "" {
			return response.Conflict("This device already has a passkey")
		}
		return audit.Record(ctx, tx, userID, "passkey_added", "passkey", id)
	})
}

// StartPasskeySignIn does not know who is asking. The device names the person.
func (s *Service) StartPasskeySignIn(ctx context.Context, address string) (question PasskeyQuestion, err error) {
	if !s.addresses.Allow(address) {
		return question, response.ErrTooMany
	}
	options, session, err := s.passkeys.BeginDiscoverableLogin(webauthn.WithUserVerification(protocol.VerificationRequired))
	if err != nil {
		return question, fmt.Errorf("start passkey sign-in: %w", err)
	}
	return ask(s.db.WithContext(ctx), nil, session, options.Response)
}

// FinishPasskeySignIn needs no second step: the device and the person were both checked.
func (s *Service) FinishPasskeySignIn(ctx context.Context, visit Visit, answer PasskeyAnswer) (token string, err error) {
	if !s.addresses.Allow(visit.Address) {
		return "", response.ErrTooMany
	}
	session, err := s.answered(ctx, answer.Question, nil)
	if err != nil {
		return "", err
	}
	parsed, err := protocol.ParseCredentialRequestResponseBytes(answer.Credential)
	if err != nil {
		return "", errPasskey
	}
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var owner keyOwner
		var problem error
		_, key, err := s.passkeys.ValidatePasskeyLogin(func(_, handle []byte) (webauthn.User, error) {
			owner, problem = loadOwner(tx, string(handle))
			return owner, problem
		}, session, parsed)
		if problem != nil && !errors.Is(problem, errPasskey) {
			return problem
		}
		// A counter that went back means that somebody copied the key.
		if err != nil || key.Authenticator.CloneWarning {
			return errPasskey
		}
		record, err := json.Marshal(key)
		if err != nil {
			return fmt.Errorf("write passkey: %w", err)
		}
		if err := tx.Exec("UPDATE passkeys SET credential = ?, last_used_at = now() WHERE credential_id = ? AND user_id = ?", string(record), key.ID, owner.id).Error; err != nil {
			return fmt.Errorf("update passkey: %w", err)
		}
		token, err = s.openSession(ctx, tx, visit, owner.id)
		return err
	})
	return token, err
}

type PasskeyResponse struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	CreatedAt  time.Time  `json:"created_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
}

func (s *Service) Passkeys(ctx context.Context, caller middleware.Principal) ([]PasskeyResponse, error) {
	list := []PasskeyResponse{}
	err := s.db.WithContext(ctx).Raw("SELECT id, name, created_at, last_used_at FROM passkeys WHERE user_id = ? ORDER BY created_at DESC", caller.UserID).Scan(&list).Error
	if err != nil {
		return nil, fmt.Errorf("list passkeys: %w", err)
	}
	return list, nil
}

func (s *Service) RemovePasskey(ctx context.Context, userID, id string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		result := tx.Exec("DELETE FROM passkeys WHERE id = ? AND user_id = ?", id, userID)
		if result.Error != nil {
			return fmt.Errorf("remove passkey: %w", result.Error)
		}
		if result.RowsAffected == 0 {
			return response.ErrNotFound
		}
		return audit.Record(ctx, tx, userID, "passkey_removed", "passkey", id)
	})
}
