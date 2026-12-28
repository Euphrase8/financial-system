package capture

import (
	"context"
	"crypto/sha256"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/wealth"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const (
	maxPaste    = 200_000 // letters
	maxMessages = 200     // in one paste, and in the review list
	maxBody     = 2_000   // letters in one message
)

type Service struct {
	db     *gorm.DB
	ledger *ledger.Service
	wealth *wealth.Service
	now    func() time.Time
}

func NewService(db *gorm.DB, money *ledger.Service, belongings *wealth.Service) *Service {
	s := &Service{db: db, ledger: money, wealth: belongings, now: time.Now}
	money.OnPosted(s.recorded)
	money.OnVoided(s.released)
	money.OnCorrecting(s.keepMessages)
	return s
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

type message struct {
	ID        string
	Body      string
	Status    string
	CreatedAt time.Time
}

type SMSRequest struct {
	Text string `json:"text"`
}

// SMSResponse counts what became of the pasted text.
type SMSResponse struct {
	Added    int `json:"added"`    // wait for review
	Known    int `json:"known"`    // pasted before
	Recorded int `json:"recorded"` // their reference is on an entry
	Refused  int `json:"refused"`  // may hold a code or a PIN; not stored
	TooLong  int `json:"too_long"` // not stored
}

// AddMessages keeps every message that may be kept. No balance changes here.
func (s *Service) AddMessages(ctx context.Context, userID string, req SMSRequest) (result SMSResponse, err error) {
	fields := request.Fields{}
	text := fields.Text("text", req.Text, 1, maxPaste)
	messages := split(text)
	if len(messages) > maxMessages {
		fields.Add("text", fmt.Sprintf("Paste %d messages or fewer at once", maxMessages))
	}
	if err := fields.Err(); err != nil {
		return result, err
	}
	err = s.ledger.Write(ctx, userID, func(tx *gorm.DB) error {
		result = SMSResponse{}
		added := map[string]bool{}
		for _, body := range messages {
			switch {
			case len([]rune(body)) > maxBody: // first, so no long text is searched
				result.TooLong++
				continue
			case secret(body):
				result.Refused++
				continue
			}
			id, err := keep(tx, userID, body)
			if err != nil {
				return err
			}
			if id == "" {
				result.Known++
			} else {
				added[id] = true
			}
		}
		reviews, err := s.review(ctx, tx)
		if err != nil {
			return err
		}
		for _, one := range reviews {
			if added[one.ID] && one.Kind == isRecorded {
				if err := s.link(ctx, tx, userID, one.ID, one.Transaction.ID); err != nil {
					return err
				}
				result.Recorded++
			}
		}
		result.Added = len(added) - result.Recorded
		return nil
	})
	return result, err
}

// keep stores a message once. A message that was ignored before comes back to the list.
func keep(tx *gorm.DB, userID, body string) (id string, err error) {
	hash := sha256.Sum256([]byte(strings.ToLower(spaces.ReplaceAllString(body, " "))))
	err = tx.Raw(`INSERT INTO raw_messages (user_id, body, body_hash, provider) VALUES (?, ?, ?, nullif(?, ''))
		ON CONFLICT (user_id, body_hash) DO UPDATE SET status = 'needs_review' WHERE raw_messages.status = 'ignored' RETURNING id`,
		userID, body, hash[:], readProvider(body)).Scan(&id).Error
	if err != nil {
		return "", fmt.Errorf("keep message: %w", err)
	}
	return id, nil
}

// Messages lists what waits for the person, with a proposal for each.
func (s *Service) Messages(ctx context.Context, userID string) (list []MessageResponse, err error) {
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		list, err = s.review(ctx, tx)
		return err
	})
	return list, err
}

func (s *Service) Ignore(ctx context.Context, userID, id string) error {
	return database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		if _, err := waiting(tx.WithContext(ctx), id); err != nil {
			return err
		}
		if err := tx.Exec("UPDATE raw_messages SET status = 'ignored' WHERE id = ?", id).Error; err != nil {
			return fmt.Errorf("ignore message: %w", err)
		}
		return nil
	})
}

type LinkRequest struct {
	TransactionID string `json:"transaction_id"`
}

// Link answers "Is this the same?" with yes.
func (s *Service) Link(ctx context.Context, userID, id string, req LinkRequest) (entry ledger.TransactionResponse, err error) {
	if !request.IsID(req.TransactionID) {
		return entry, response.Invalid(map[string]string{"transaction_id": "Choose an entry"})
	}
	err = s.ledger.Write(ctx, userID, func(tx *gorm.DB) error {
		if err := s.link(ctx, tx, userID, id, req.TransactionID); err != nil {
			return err
		}
		entry, err = s.ledger.Find(ctx, tx, req.TransactionID)
		return err
	})
	return entry, err
}

func waiting(tx *gorm.DB, id string) (message, error) {
	var found message
	if err := tx.Raw("SELECT id, body, status, created_at FROM raw_messages WHERE id = ?", id).Scan(&found).Error; err != nil {
		return found, fmt.Errorf("find message: %w", err)
	}
	if found.ID == "" {
		return found, response.ErrNotFound
	}
	if found.Status == "recorded" {
		return found, response.Conflict("This message is already recorded")
	}
	return found, nil
}

func (s *Service) link(ctx context.Context, tx *gorm.DB, userID, id, transactionID string) error {
	entry, err := s.ledger.Find(ctx, tx, transactionID)
	if err != nil {
		return err
	}
	source, target := "", ""
	if entry.Account != nil {
		source = entry.Account.ID
	}
	if entry.ToAccount != nil {
		target = entry.ToAccount.ID
	}
	return s.mark(ctx, tx, userID, id, transactionID, source, target, entry.OccurredAt)
}

// mark ties a message to its entry, and keeps the balance that the message told.
func (s *Service) mark(ctx context.Context, tx *gorm.DB, userID, id, transactionID, source, target string, at time.Time) error {
	tx = tx.WithContext(ctx)
	found, err := waiting(tx, id)
	if err != nil {
		return err
	}
	if err := tx.Exec("UPDATE raw_messages SET status = 'recorded', transaction_id = ? WHERE id = ?", transactionID, id).Error; err != nil {
		return fmt.Errorf("record message: %w", err)
	}
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return err
	}
	location, err := settings.Location()
	if err != nil {
		return fmt.Errorf("load time zone: %w", err)
	}
	reading := read(found.Body, location, s.now())
	account := source
	if reading.Direction == "in" && target != "" {
		account = target
	}
	if reading.Balance == nil || !reading.HasTime || account == "" {
		return nil
	}
	if reading.OccurredAt.After(at) {
		at = *reading.OccurredAt // the entry must count in the balance of that moment
	}
	return s.ledger.SeenBalance(ctx, tx, userID, id, account, *reading.Balance, at, "sms")
}

func (s *Service) recorded(ctx context.Context, tx *gorm.DB, userID string, posted ledger.Posted) error {
	for _, id := range posted.Entry.MessageIDs {
		entry := posted.Entry
		if err := s.mark(ctx, tx, userID, id, posted.ID, entry.AccountID, entry.ToAccountID, entry.OccurredAt); err != nil {
			return err
		}
	}
	return nil
}

// released: a cancelled entry was wrong. Its message leaves the list, and can be pasted again.
func (s *Service) released(ctx context.Context, tx *gorm.DB, _, transactionID, _ string) error {
	err := tx.WithContext(ctx).Exec("UPDATE raw_messages SET status = 'ignored', transaction_id = NULL WHERE transaction_id = ?", transactionID).Error
	if err != nil {
		return fmt.Errorf("release messages: %w", err)
	}
	return nil
}

// keepMessages moves the messages and files of a corrected entry to the new one.
func (s *Service) keepMessages(ctx context.Context, tx *gorm.DB, _, originalID string, _ ledger.Entry) (ledger.CorrectedFunc, error) {
	tx = tx.WithContext(ctx)
	var ids []string
	if err := tx.Raw("SELECT id FROM raw_messages WHERE transaction_id = ?", originalID).Scan(&ids).Error; err != nil {
		return nil, fmt.Errorf("messages of entry: %w", err)
	}
	return func(newID string) error {
		if len(ids) > 0 {
			if err := tx.Exec("UPDATE raw_messages SET status = 'recorded', transaction_id = ? WHERE id IN ?", newID, ids).Error; err != nil {
				return fmt.Errorf("keep messages: %w", err)
			}
		}
		if err := tx.Exec("UPDATE attachments SET transaction_id = ? WHERE transaction_id = ?", newID, originalID).Error; err != nil {
			return fmt.Errorf("keep attachments: %w", err)
		}
		return nil
	}, nil
}

// Export gives the person all their messages.
func (s *Service) Export(ctx context.Context, tx *gorm.DB) (any, error) {
	rows := []map[string]any{}
	if err := tx.WithContext(ctx).Raw("SELECT id, body, status, transaction_id, created_at FROM raw_messages ORDER BY created_at, id").Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("export messages: %w", err)
	}
	files := []map[string]any{}
	if err := tx.WithContext(ctx).Raw("SELECT id, transaction_id, investment_id, file_name, content_type, octet_length(content) AS size, created_at FROM attachments ORDER BY created_at, id").Scan(&files).Error; err != nil {
		return nil, fmt.Errorf("export attachments: %w", err)
	}
	return map[string]any{"messages": rows, "files": files}, nil
}
