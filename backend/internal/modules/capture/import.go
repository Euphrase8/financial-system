package capture

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

// ImportRow is one movement of the statement, compared with what is recorded.
type ImportRow struct {
	Line        int                         `json:"line"` // as in the file, from 1
	OccurredAt  time.Time                   `json:"occurred_at"`
	Details     string                      `json:"details"`
	Reference   string                      `json:"reference"`
	Amount      int64                       `json:"amount"` // plus is money in
	Kind        string                      `json:"kind"`
	CategoryID  string                      `json:"category_id"`
	Transaction *ledger.TransactionResponse `json:"transaction"`
}

type RowError struct {
	Line    int    `json:"line"`
	Message string `json:"message"`
}

// Closing is the last balance that the statement shows.
type Closing struct {
	Balance int64     `json:"balance"`
	At      time.Time `json:"at"`
}

// ImportResponse shows what a file holds. Nothing is saved.
type ImportResponse struct {
	Columns  Columns     `json:"columns"`
	Clear    bool        `json:"clear"` // false asks the person to name the columns
	Headings []string    `json:"headings"`
	Sample   [][]string  `json:"sample"`
	Rows     []ImportRow `json:"rows"`
	Errors   []RowError  `json:"errors"` // while there is one, nothing can be imported
	Closing  *Closing    `json:"closing"`
}

type movement struct {
	ImportRow
	timed   bool
	balance *int64
}

var notMovement = regexp.MustCompile(`(?i)\b(total|totals|jumla|opening|closing|brought forward|carried forward|b/f|c/f|balance)\b`)

// movements reads the rows under the heading.
func movements(table [][]string, c Columns, location *time.Location, now time.Time) (list []movement, broken []RowError) {
	american := monthFirst(table, c)
	fail := func(line int, message string) { broken = append(broken, RowError{line, message}) }
	for i := c.Header + 1; i < len(table); i++ {
		row, line := table[i], i+1
		if strings.TrimSpace(strings.Join(row, "")) == "" {
			continue
		}
		day := cell(row, c.Date)
		if day == "" && notMovement.MatchString(strings.Join(row, " ")) {
			continue // a total
		}
		var moved int64
		ok := true
		if c.Amount >= 0 {
			moved, ok = cellAmount(cell(row, c.Amount))
		} else {
			out, okOut := cellAmount(cell(row, c.Debit))
			in, okIn := cellAmount(cell(row, c.Credit))
			ok = okOut && okIn
			if in != 0 && out != 0 {
				fail(line, "The row has money in and money out")
				continue
			}
			moved = max(in, -in) - max(out, -out)
		}
		if day == "" && moved == 0 {
			continue // a longer description or a footer
		}
		if !ok {
			fail(line, "The amount cannot be read")
			continue
		}
		at, timed, known := cellMoment(day, american, location)
		switch {
		case !known && moved == 0:
			continue
		case !known:
			fail(line, "The date cannot be read")
			continue
		case at.After(now.Add(24*time.Hour)) || at.Year() < 2000:
			fail(line, "The date is not in the past")
			continue
		}
		one := movement{timed: timed, ImportRow: ImportRow{Line: line, OccurredAt: at, Amount: moved, Details: short(cell(row, c.Details), 200), Reference: short(cell(row, c.Reference), 80)}}
		if text := cell(row, c.Balance); text != "" && c.Balance >= 0 {
			if balance, ok := cellAmount(text); ok {
				one.balance = &balance
			}
		}
		if moved != 0 {
			list = append(list, one)
		}
	}
	return list, broken
}

func short(text string, letters int) string {
	text = strings.TrimSpace(spaces.ReplaceAllString(text, " "))
	if all := []rune(text); len(all) > letters {
		return string(all[:letters])
	}
	return text
}

// closing finds the last balance. The balances themselves tell which end of the file is newest.
func closing(list []movement, now time.Time) *Closing {
	down, up := 0, 0
	for i := 1; i < len(list); i++ {
		before, after := list[i-1], list[i]
		if before.balance == nil || after.balance == nil {
			continue
		}
		if *before.balance+after.Amount == *after.balance {
			down++
		}
		if *after.balance+before.Amount == *before.balance {
			up++
		}
	}
	if len(list) == 0 {
		return nil
	}
	first, last := list[0], list[len(list)-1]
	newest := last
	if up > down || (up == down && first.OccurredAt.After(last.OccurredAt)) {
		newest = first
	}
	if newest.balance == nil {
		return nil
	}
	at := newest.OccurredAt
	if !newest.timed {
		at = time.Date(at.Year(), at.Month(), at.Day(), 23, 59, 59, 0, at.Location())
	}
	if at.After(now) {
		at = now
	}
	return &Closing{*newest.balance, at}
}

func (s *Service) Preview(ctx context.Context, userID, accountID string, content []byte, chosen *Columns) (answer ImportResponse, err error) {
	answer = ImportResponse{Headings: []string{}, Sample: [][]string{}, Rows: []ImportRow{}, Errors: []RowError{}}
	if !request.IsID(accountID) {
		return answer, response.Invalid(map[string]string{"account_id": "Choose an account"})
	}
	table, err := readTable(content)
	if err != nil {
		return answer, err
	}
	answer.Columns = findColumns(table)
	if chosen != nil {
		if !chosen.valid(table) {
			return answer, response.Invalid(map[string]string{"columns": "Choose columns from the file"})
		}
		answer.Columns = *chosen
	}
	header := max(0, answer.Columns.Header)
	if header < len(table) {
		answer.Headings = table[header]
		answer.Sample = append(answer.Sample, table[header+1:min(len(table), header+4)]...)
	}
	if answer.Clear = answer.Columns.clear(); !answer.Clear {
		return answer, nil
	}
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		return s.compare(ctx, tx, accountID, table, &answer)
	})
	return answer, err
}

func (s *Service) compare(ctx context.Context, tx *gorm.DB, accountID string, table [][]string, answer *ImportResponse) error {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return err
	}
	location, err := settings.Location()
	if err != nil {
		return fmt.Errorf("load time zone: %w", err)
	}
	accounts, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return err
	}
	active, known := []ledger.AccountResponse{}, false
	for _, one := range accounts {
		if one.ArchivedAt == nil {
			active = append(active, one)
			known = known || one.ID == accountID
		}
	}
	if !known {
		return response.ErrNotFound
	}
	found, broken := movements(table, answer.Columns, location, s.now())
	if broken != nil {
		answer.Errors = broken
	}
	if len(found) > maxRows {
		return tooMany()
	}
	if len(found) == 0 && len(broken) == 0 {
		return fileError("The file has no movements")
	}
	answer.Closing = closing(found, s.now())
	var first, last time.Time
	var references []string
	for _, one := range found {
		if first.IsZero() || one.OccurredAt.Before(first) {
			first = one.OccurredAt
		}
		if one.OccurredAt.After(last) {
			last = one.OccurredAt
		}
		if one.Reference != "" {
			references = append(references, one.Reference)
		}
	}
	habits, err := s.ledger.Habits(ctx, tx)
	if err != nil {
		return err
	}
	existing, err := s.loadKnown(ctx, tx, active, references, first, last, location)
	if err != nil {
		return err
	}
	entries := existing.entries()
	for _, one := range found {
		c := candidate{accountID: accountID, in: one.Amount > 0, amount: max(one.Amount, -one.Amount), on: one.OccurredAt, reference: one.Reference}
		row, id := one.ImportRow, ""
		if row.Kind, id = existing.find(c, location); id != "" {
			entry, ok := entries[id]
			if !ok {
				if entry, err = s.ledger.Find(ctx, tx, id); err != nil {
					return err
				}
			}
			row.Transaction = &entry
		}
		direction := "out"
		if c.in {
			direction = "in"
		}
		row.CategoryID = habits[ledger.Habit{Payee: strings.ToLower(row.Details), Direction: direction}]
		answer.Rows = append(answer.Rows, row)
	}
	return nil
}

func (k *known) entries() map[string]ledger.TransactionResponse {
	all := map[string]ledger.TransactionResponse{}
	for _, list := range k.byAccount {
		for _, one := range list {
			all[one.ID] = one.TransactionResponse
		}
	}
	return all
}

// SaveRow is one row that the person chose. Corrects names the entry that becomes a transfer.
type SaveRow struct {
	Line     int    `json:"line"`
	Corrects string `json:"corrects"`
	ledger.EntryRequest
}

type SaveRequest struct {
	AccountID string    `json:"account_id"`
	Rows      []SaveRow `json:"rows"`
	Closing   *struct {
		ClientID string `json:"client_id"`
		Closing
	} `json:"closing"`
}

type SaveResponse struct {
	Saved      int    `json:"saved"`
	Difference *int64 `json:"difference"` // statement less records; nil without a closing balance
}

// Save records every chosen row, or none of them.
func (s *Service) Save(ctx context.Context, userID string, req SaveRequest) (answer SaveResponse, err error) {
	fields := request.Fields{}
	if !request.IsID(req.AccountID) {
		fields.Add("account_id", "Choose an account")
	}
	if len(req.Rows) > maxRows {
		fields.Add("rows", "Import 5,000 rows or fewer at once")
	}
	if req.Closing != nil {
		fields.ClientID(req.Closing.ClientID)
		if req.Closing.At.After(s.now().Add(time.Minute)) || req.Closing.At.Year() < 2000 {
			fields.Add("closing", "The date is not in the past")
		}
	}
	if err := fields.Err(); err != nil {
		return answer, err
	}
	err = s.ledger.Write(ctx, userID, func(tx *gorm.DB) error {
		for _, row := range req.Rows {
			row.Source = "import"
			var err error
			if row.AccountID != req.AccountID && row.ToAccountID != req.AccountID {
				err = response.Invalid(map[string]string{"account_id": "The row belongs to another account"})
			} else if row.Corrects != "" {
				_, err = s.ledger.CorrectIn(ctx, tx, userID, row.Corrects, row.EntryRequest)
			} else {
				err = s.ledger.RecordIn(ctx, tx, userID, row.EntryRequest)
			}
			if err != nil {
				return rowError(row.Line, err)
			}
		}
		answer.Saved = len(req.Rows)
		if req.Closing == nil {
			return nil
		}
		if err := s.ledger.SeenBalance(ctx, tx, userID, req.Closing.ClientID, req.AccountID, req.Closing.Balance, req.Closing.At, "import"); err != nil {
			return err
		}
		accounts, err := s.ledger.Accounts(ctx, tx, &req.Closing.At)
		if err != nil {
			return err
		}
		for _, one := range accounts {
			if one.ID == req.AccountID {
				difference := req.Closing.Balance - one.Balance
				answer.Difference = &difference
			}
		}
		return nil
	})
	return answer, err
}

// rowError names the line, so the person can find it in the file.
func rowError(line int, err error) error {
	var safe *response.Error
	if !errors.As(err, &safe) {
		return err
	}
	message := safe.Message
	for _, field := range safe.Fields {
		message = field
	}
	named := *safe
	named.Message, named.Fields = fmt.Sprintf("Row %d: %s. Nothing was imported.", line, strings.TrimSuffix(message, ".")), nil
	return &named
}
