package ledger

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

// Post is the only way to write a transaction. It must run inside a write
// transaction of the user. An entry whose ClientID is already stored is not saved
// again: created is then false and the first one is returned.
func (s *Service) Post(ctx context.Context, tx *gorm.DB, userID string, entry Entry) (posted Posted, created bool, err error) {
	if entry.Source == "" {
		entry.Source = "manual"
	}
	if err := entry.validate(s.now()); err != nil {
		return Posted{}, false, err
	}
	tx = tx.WithContext(ctx)
	existing, err := findByClientID(tx, entry.ClientID)
	if err != nil {
		return Posted{}, false, err
	}
	if existing.ID != "" {
		return Posted{ID: existing.ID, Entry: entry}, false, nil
	}
	if err := checkTargets(tx, entry); err != nil {
		return Posted{}, false, err
	}
	system, err := findSystemCategories(tx)
	if err != nil {
		return Posted{}, false, err
	}
	lines, err := buildLines(entry, system)
	if err != nil {
		return Posted{}, false, err
	}

	posted = Posted{Entry: entry}
	err = tx.Raw(`INSERT INTO transactions (user_id, type, occurred_at, amount, fee, payee, note, source, client_id)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
		userID, storedType[entry.Kind], entry.OccurredAt, entry.Amount, entry.Fee, entry.Payee, entry.Note, entry.Source, entry.ClientID,
	).Scan(&posted.ID).Error
	if err != nil {
		return Posted{}, false, fmt.Errorf("insert transaction: %w", err)
	}
	for _, line := range lines {
		err := tx.Exec(`INSERT INTO transaction_lines (user_id, transaction_id, account_id, category_id, investment_id, debt_id, is_equity, amount)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			userID, posted.ID, line.AccountID, line.CategoryID, line.InvestmentID, line.DebtID, line.IsEquity, line.Amount).Error
		if err != nil {
			return Posted{}, false, fmt.Errorf("insert line: %w", err)
		}
	}
	if err := addReference(tx, userID, posted.ID, entry.AccountID, "reference", entry.Reference); err != nil {
		return Posted{}, false, err
	}
	if err := addReference(tx, userID, posted.ID, entry.ToAccountID, "to_reference", entry.ToReference); err != nil {
		return Posted{}, false, err
	}
	for _, hook := range s.onPosted {
		if err := hook(ctx, tx, userID, posted); err != nil {
			return Posted{}, false, err
		}
	}
	return posted, true, nil
}

// checkTargets refuses missing, archived and mismatched accounts and categories.
func checkTargets(tx *gorm.DB, entry Entry) error {
	for field, id := range map[string]string{"account_id": entry.AccountID, "to_account_id": entry.ToAccountID} {
		if id == "" {
			continue
		}
		account, err := findAccount(tx, id)
		if err != nil {
			return err
		}
		if account.ArchivedAt != nil {
			return response.Invalid(map[string]string{field: account.Name + " is archived"})
		}
	}
	if entry.CategoryID == "" {
		return nil
	}
	category, err := findCategory(tx, entry.CategoryID)
	if err != nil {
		return err
	}
	if category.ArchivedAt != nil {
		return response.Invalid(map[string]string{"category_id": category.Name + " is archived"})
	}
	if (entry.Kind == Income) != (category.Direction == "in") {
		return response.Invalid(map[string]string{"category_id": "This category is for the other direction"})
	}
	return nil
}

func addReference(tx *gorm.DB, userID, transactionID, accountID, field, reference string) error {
	if reference == "" {
		return nil
	}
	var first struct {
		OccurredAt time.Time
		Payee      string
		Account    string
	}
	err := tx.Raw(`SELECT t.occurred_at, t.payee, a.name AS account FROM transaction_references r
		JOIN transactions t ON t.id = r.transaction_id JOIN accounts a ON a.id = r.account_id
		WHERE r.account_id = ? AND r.reference = ?`, accountID, reference).Scan(&first).Error
	if err != nil {
		return fmt.Errorf("find reference: %w", err)
	}
	if first.Account != "" {
		location, err := userLocation(tx)
		if err != nil {
			return err
		}
		entry := first.Account
		if first.Payee != "" {
			entry += ", " + first.Payee
		}
		return fieldConflict(field, fmt.Sprintf("%s is already recorded: %s, %s", reference, entry, first.OccurredAt.In(location).Format("2 January 2006")))
	}
	err = tx.Exec("INSERT INTO transaction_references (user_id, account_id, reference, transaction_id) VALUES (?, ?, ?, ?)",
		userID, accountID, reference, transactionID).Error
	if err != nil {
		return fmt.Errorf("insert reference: %w", err)
	}
	return nil
}

// Void cancels an entry with a reversal at the same moment, so past balances become
// right too. Sending the same clientID again changes nothing.
func (s *Service) Void(ctx context.Context, tx *gorm.DB, userID, id, clientID string) error {
	fields := request.Fields{}
	fields.ClientID(clientID)
	if err := fields.Err(); err != nil {
		return err
	}
	tx = tx.WithContext(ctx)
	original, err := findTransaction(tx, id)
	if err != nil {
		return err
	}
	if original.Type == typeReversal {
		return response.Conflict("A cancellation cannot be cancelled. Record the entry again instead.")
	}
	earlier, err := findByClientID(tx, clientID)
	if err != nil {
		return err
	}
	if earlier.ID != "" {
		if earlier.ReversesID != nil && *earlier.ReversesID == id {
			return nil
		}
		return response.Invalid(map[string]string{"client_id": "This client_id is already used"})
	}
	if original.VoidedAt != nil {
		return response.Conflict("This entry is already cancelled")
	}
	if err := refuseArchived(tx, id); err != nil {
		return err
	}

	var reversalID string
	err = tx.Raw(`INSERT INTO transactions (user_id, type, occurred_at, amount, fee, payee, note, source, client_id, reverses_id)
		SELECT user_id, 'reversal', occurred_at, amount, fee, payee, note, 'system', ?, id FROM transactions WHERE id = ? RETURNING id`,
		clientID, id).Scan(&reversalID).Error
	if err != nil {
		return fmt.Errorf("insert reversal: %w", err)
	}
	for _, step := range []struct {
		name, query string
		args        []any
	}{
		{"reverse lines", `INSERT INTO transaction_lines (user_id, transaction_id, account_id, category_id, investment_id, debt_id, is_equity, amount)
			SELECT user_id, ?::uuid, account_id, category_id, investment_id, debt_id, is_equity, -amount FROM transaction_lines WHERE transaction_id = ? ORDER BY id`, []any{reversalID, id}},
		{"mark cancelled", "UPDATE transactions SET voided_at = now() WHERE id = ?", []any{id}},
		{"free references", "DELETE FROM transaction_references WHERE transaction_id = ?", []any{id}},
	} {
		if err := tx.Exec(step.query, step.args...).Error; err != nil {
			return fmt.Errorf("%s: %w", step.name, err)
		}
	}
	for _, hook := range s.onVoided {
		if err := hook(ctx, tx, userID, id, reversalID); err != nil {
			return err
		}
	}
	return nil
}

func refuseArchived(tx *gorm.DB, transactionID string) error {
	var name string
	err := tx.Raw(`SELECT a.name FROM transaction_lines l JOIN accounts a ON a.id = l.account_id
		WHERE l.transaction_id = ? AND a.archived_at IS NOT NULL LIMIT 1`, transactionID).Scan(&name).Error
	if err != nil {
		return fmt.Errorf("check archived accounts: %w", err)
	}
	if name != "" {
		return response.Conflict(name + " is archived. Restore it first.")
	}
	return nil
}

func (s *Service) Record(ctx context.Context, userID string, req EntryRequest) (view TransactionResponse, created bool, err error) {
	if err := checkRequest(req, req.Type == "income" || req.Type == "expense" || req.Type == "transfer"); err != nil {
		return view, false, err
	}
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		posted, isNew, err := s.Post(ctx, tx, userID, req.entry())
		if err != nil {
			return err
		}
		created = isNew
		view, err = viewOne(tx, posted.ID)
		return err
	})
	return view, created, err
}

func checkRequest(req EntryRequest, typeAllowed bool) error {
	fields := request.Fields{}
	if !typeAllowed {
		fields.Add("type", "Choose income, expense or transfer")
	}
	if !slices.Contains(entrySources, req.Source) {
		fields.Add("source", "This source is not known")
	}
	return fields.Err()
}

// Correct cancels an entry and records the right one, both or neither.
func (s *Service) Correct(ctx context.Context, userID, id string, req EntryRequest) (view TransactionResponse, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		newID, err := s.CorrectIn(ctx, tx, userID, id, req)
		if err != nil {
			return err
		}
		if err := s.finish(ctx, tx); err != nil {
			return err
		}
		view, err = viewOne(tx, newID)
		return err
	})
	return view, err
}

// CorrectIn does the same inside the write transaction of another module.
func (s *Service) CorrectIn(ctx context.Context, tx *gorm.DB, userID, id string, req EntryRequest) (newID string, err error) {
	tx = tx.WithContext(ctx)
	original, err := findTransaction(tx, id)
	if err != nil {
		return "", err
	}
	known := req.Type == "income" || req.Type == "expense" || req.Type == "transfer"
	if err := checkRequest(req, known || (req.Type == "opening" && original.Type == "opening")); err != nil {
		return "", err
	}
	if original.ClientID == req.ClientID {
		return "", response.Invalid(map[string]string{"client_id": "A correction needs its own client_id"})
	}
	// The answer to an earlier try was lost, and the correction is already stored.
	earlier, err := findByClientID(tx, req.ClientID)
	if err != nil || earlier.ID != "" {
		return earlier.ID, err
	}
	switch original.Type {
	case "income", "expense", "transfer", "opening":
	case typeReversal:
		return "", response.Conflict("A cancellation cannot be corrected")
	default:
		return "", response.Conflict("Cancel this entry and record it again")
	}
	if (original.Type == "opening") != (req.Type == "opening") {
		return "", response.Invalid(map[string]string{"type": "An opening balance stays an opening balance"})
	}

	var reversalClientID string
	if err := tx.Raw("SELECT gen_random_uuid()").Scan(&reversalClientID).Error; err != nil {
		return "", fmt.Errorf("make client id: %w", err)
	}
	entry := req.entry()
	entry.Source = original.Source
	var links []CorrectedFunc
	for _, hook := range s.onCorrecting {
		link, err := hook(ctx, tx, userID, id, entry)
		if err != nil {
			return "", err
		}
		if link != nil {
			links = append(links, link)
		}
	}
	if err := s.Void(ctx, tx, userID, id, reversalClientID); err != nil {
		return "", err
	}
	posted, _, err := s.Post(ctx, tx, userID, entry)
	if err != nil {
		return "", err
	}
	for _, link := range links {
		if err := link(posted.ID); err != nil {
			return "", err
		}
	}
	return posted.ID, nil
}

// RecordIn posts what a person asked for, inside the write transaction of another module.
func (s *Service) RecordIn(ctx context.Context, tx *gorm.DB, userID string, req EntryRequest) error {
	if err := checkRequest(req, req.Type == "income" || req.Type == "expense" || req.Type == "transfer"); err != nil {
		return err
	}
	_, _, err := s.Post(ctx, tx, userID, req.entry())
	return err
}

func (s *Service) Cancel(ctx context.Context, userID, id string, req ClientRequest) (view TransactionResponse, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		if err := s.Void(ctx, tx, userID, id, req.ClientID); err != nil {
			return err
		}
		if err := s.finish(ctx, tx); err != nil {
			return err
		}
		view, err = viewOne(tx, id)
		return err
	})
	return view, err
}
