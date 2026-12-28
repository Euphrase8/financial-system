package ledger

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/platform/response"
)

// Filter narrows the list. Days are in the person's own time zone.
type Filter struct {
	Text         string
	AccountID    string
	CategoryID   string
	InvestmentID string
	DebtID       string
	Type         string
	From         *time.Time
	To           *time.Time
	Corrections  bool // also show cancelled entries and their reversals
	Page         int
	Limit        int
}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// where builds conditions on "transactions t" from fixed text; values stay parameters.
func (f Filter) where(location *time.Location) (string, []any) {
	conditions, args := []string{"true"}, []any{}
	add := func(condition string, values ...any) {
		conditions, args = append(conditions, condition), append(args, values...)
	}
	if !f.Corrections {
		add("t.voided_at IS NULL AND t.type <> 'reversal'")
	}
	if f.Type != "" {
		add("t.type = ?", f.Type)
	}
	midnight := func(day time.Time) time.Time {
		return time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, location)
	}
	if f.From != nil {
		add("t.occurred_at >= ?", midnight(*f.From))
	}
	if f.To != nil {
		add("t.occurred_at < ?", midnight(f.To.AddDate(0, 0, 1)))
	}
	if f.AccountID != "" {
		add("EXISTS (SELECT 1 FROM transaction_lines l WHERE l.user_id = t.user_id AND l.transaction_id = t.id AND l.account_id = ?)", f.AccountID)
	}
	if f.CategoryID != "" {
		add("EXISTS (SELECT 1 FROM transaction_lines l WHERE l.user_id = t.user_id AND l.transaction_id = t.id AND l.category_id = ?)", f.CategoryID)
	}
	if f.InvestmentID != "" {
		add("EXISTS (SELECT 1 FROM transaction_lines l WHERE l.user_id = t.user_id AND l.transaction_id = t.id AND l.investment_id = ?)", f.InvestmentID)
	}
	if f.DebtID != "" {
		add("EXISTS (SELECT 1 FROM transaction_lines l WHERE l.user_id = t.user_id AND l.transaction_id = t.id AND l.debt_id = ?)", f.DebtID)
	}
	if text := strings.TrimSpace(f.Text); text != "" {
		like := "%" + likeEscaper.Replace(text) + "%"
		// Typing 15,000 or 15000 finds that amount.
		amount := int64(-1)
		if value, err := strconv.ParseInt(strings.NewReplacer(",", "", " ", "").Replace(text), 10, 54); err == nil && value > 0 {
			amount = value * 100
		}
		add(`(t.payee ILIKE ? OR t.note ILIKE ? OR t.amount = ?
			OR EXISTS (SELECT 1 FROM transaction_references r WHERE r.transaction_id = t.id AND r.reference ILIKE ?)
			OR EXISTS (SELECT 1 FROM transaction_lines l LEFT JOIN accounts a ON a.id = l.account_id LEFT JOIN categories c ON c.id = l.category_id
				WHERE l.transaction_id = t.id AND (a.name ILIKE ? OR c.name ILIKE ?)))`, like, like, amount, like, like, like)
	}
	return strings.Join(conditions, " AND "), args
}

func (s *Service) List(ctx context.Context, userID string, filter Filter) (list ListResponse, err error) {
	list = ListResponse{Data: []TransactionResponse{}, Days: []DayTotal{}, Page: filter.Page, Limit: filter.Limit}
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		if filter.AccountID != "" {
			if _, err := findAccount(tx, filter.AccountID); err != nil {
				return err
			}
		}
		location, err := userLocation(tx)
		if err != nil {
			return err
		}
		where, args := filter.where(location)
		if err := tx.Raw("SELECT count(*) FROM transactions t WHERE "+where, args...).Scan(&list.Total).Error; err != nil {
			return fmt.Errorf("count transactions: %w", err)
		}
		var rows []transaction
		err = tx.Raw("SELECT "+transactionColumns+" FROM transactions t WHERE "+where+
			" ORDER BY t.occurred_at DESC, t.created_at DESC, t.id DESC LIMIT ? OFFSET ?",
			append(args, filter.Limit, (filter.Page-1)*filter.Limit)...).Scan(&rows).Error
		if err != nil {
			return fmt.Errorf("list transactions: %w", err)
		}
		if len(rows) == 0 {
			return nil
		}
		if list.Data, err = views(tx, rows, filter.AccountID); err != nil {
			return err
		}
		if filter.AccountID != "" {
			if err := addRunningBalance(tx, list.Data, filter); err != nil {
				return err
			}
		}
		list.Days, err = dayTotals(tx, rows, filter, where, args, location)
		return err
	})
	return list, err
}

// addRunningBalance shows the balance after each row. Cancelled entries and their
// reversals leave it out together, so the statement still adds up without them.
func addRunningBalance(tx *gorm.DB, data []TransactionResponse, filter Filter) error {
	ids := make([]string, len(data))
	for i, row := range data {
		ids[i] = row.ID
	}
	var rows []struct {
		ID      string
		Balance int64
	}
	err := tx.Raw(`SELECT id, balance FROM (
			SELECT t.id, (sum(sum(l.amount)) OVER (ORDER BY t.occurred_at, t.created_at, t.id))::bigint AS balance
			FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id
			WHERE l.account_id = ? AND (? OR (t.voided_at IS NULL AND t.type <> 'reversal'))
			GROUP BY t.id, t.occurred_at, t.created_at
		) running WHERE id IN ?`, filter.AccountID, filter.Corrections, ids).Scan(&rows).Error
	if err != nil {
		return fmt.Errorf("running balance: %w", err)
	}
	balances := make(map[string]int64, len(rows))
	for _, row := range rows {
		balances[row.ID] = row.Balance
	}
	for i := range data {
		balance := balances[data[i].ID]
		data[i].Balance = &balance
	}
	return nil
}

func dayTotals(tx *gorm.DB, rows []transaction, filter Filter, where string, args []any, location *time.Location) ([]DayTotal, error) {
	newest, oldest := rows[0].OccurredAt.In(location), rows[len(rows)-1].OccurredAt.In(location)
	start := time.Date(oldest.Year(), oldest.Month(), oldest.Day(), 0, 0, 0, 0, location)
	end := time.Date(newest.Year(), newest.Month(), newest.Day()+1, 0, 0, 0, 0, location)
	query := `SELECT to_char(t.occurred_at AT TIME ZONE ?, 'YYYY-MM-DD') AS "on", sum(l.amount)::bigint AS change
		FROM transactions t JOIN transaction_lines l ON l.user_id = t.user_id AND l.transaction_id = t.id
		WHERE l.account_id IS NOT NULL AND t.occurred_at >= ? AND t.occurred_at < ? AND ` + where
	all := append([]any{location.String(), start, end}, args...)
	if filter.AccountID != "" {
		query += " AND l.account_id = ?"
		all = append(all, filter.AccountID)
	}
	days := []DayTotal{}
	if err := tx.Raw(query+` GROUP BY 1 ORDER BY 1 DESC`, all...).Scan(&days).Error; err != nil {
		return nil, fmt.Errorf("day totals: %w", err)
	}
	return days, nil
}

func (s *Service) Get(ctx context.Context, userID, id string) (view TransactionResponse, err error) {
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		view, err = viewOne(tx, id)
		return err
	})
	return view, err
}

func viewOne(tx *gorm.DB, id string) (TransactionResponse, error) {
	row, err := findTransaction(tx, id)
	if err != nil {
		return TransactionResponse{}, err
	}
	list, err := views(tx, []transaction{row}, "")
	if err != nil {
		return TransactionResponse{}, err
	}
	if len(list) == 0 {
		return TransactionResponse{}, response.ErrNotFound
	}
	return list[0], nil
}

type lineRow struct {
	TransactionID string
	AccountID     *string
	AccountName   *string
	CategoryID    *string
	CategoryName  *string
	Reference     *string
	Amount        int64
}

// views adds names, references and the change of money to each transaction, with one query for all.
func views(tx *gorm.DB, rows []transaction, accountID string) ([]TransactionResponse, error) {
	ids := make([]string, len(rows))
	for i, row := range rows {
		ids[i] = row.ID
	}
	var found []lineRow
	err := tx.Raw(`SELECT l.transaction_id, l.account_id, a.name AS account_name, l.category_id, c.name AS category_name, r.reference, l.amount
		FROM transaction_lines l
		LEFT JOIN accounts a ON a.id = l.account_id
		LEFT JOIN categories c ON c.id = l.category_id
		LEFT JOIN transaction_references r ON r.transaction_id = l.transaction_id AND r.account_id = l.account_id
		WHERE l.transaction_id IN ? ORDER BY l.id`, ids).Scan(&found).Error
	if err != nil {
		return nil, fmt.Errorf("load lines: %w", err)
	}
	lines := make(map[string][]lineRow, len(rows))
	for _, line := range found {
		lines[line.TransactionID] = append(lines[line.TransactionID], line)
	}
	list := make([]TransactionResponse, len(rows))
	for i, row := range rows {
		list[i] = view(row, lines[row.ID], accountID)
	}
	return list, nil
}

func view(row transaction, lines []lineRow, accountID string) TransactionResponse {
	result := TransactionResponse{
		ID: row.ID, Type: row.Type, OccurredAt: row.OccurredAt, Amount: row.Amount, Fee: row.Fee, Payee: row.Payee, Note: row.Note,
		Source: row.Source, ReversesID: row.ReversesID, VoidedAt: row.VoidedAt, CreatedAt: row.CreatedAt,
	}
	accounts := 0
	for _, line := range lines {
		if line.AccountID != nil {
			accounts++
		}
	}
	for _, line := range lines {
		switch {
		case line.AccountID != nil:
			if accountID == "" || accountID == *line.AccountID {
				result.Change += line.Amount
			}
			reference := ""
			if line.Reference != nil {
				reference = *line.Reference
			}
			// Money leaves the first account of a transfer. A reversal runs the other way.
			receives := (line.Amount > 0) != (row.Type == typeReversal)
			if accounts == 2 && receives {
				result.ToAccount, result.ToReference = &Named{*line.AccountID, *line.AccountName}, reference
			} else {
				result.Account, result.Reference = &Named{*line.AccountID, *line.AccountName}, reference
			}
		// The first category line is the purpose; the line for the fee comes after it.
		case line.CategoryID != nil && result.Category == nil && accounts == 1 && (line.Amount == row.Amount || line.Amount == -row.Amount):
			result.Category = &Named{*line.CategoryID, *line.CategoryName}
		}
	}
	return result
}
