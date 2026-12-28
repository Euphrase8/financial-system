package ledger

import "fmt"

// Line puts money into one place, or takes it out when Amount is below zero.
type Line struct {
	AccountID    *string
	CategoryID   *string
	InvestmentID *string
	DebtID       *string
	IsEquity     bool
	Amount       int64
}

// systemCategories are the two categories the system itself writes to.
type systemCategories struct{ fees, unexplainedIn, unexplainedOut string }

// buildLines follows the table in docs/01-database.md. The lines always add up to zero.
func buildLines(entry Entry, system systemCategories) ([]Line, error) {
	account := func(id string, amount int64) Line { return Line{AccountID: &id, Amount: amount} }
	category := func(id string, amount int64) Line { return Line{CategoryID: &id, Amount: amount} }
	investment := func(amount int64) Line { return Line{InvestmentID: &entry.InvestmentID, Amount: amount} }
	debt := func(amount int64) Line { return Line{DebtID: &entry.DebtID, Amount: amount} }
	equity := func(amount int64) Line { return Line{IsEquity: true, Amount: amount} }

	amount, cost := entry.Amount, entry.Amount+entry.Fee
	var lines []Line
	switch entry.Kind {
	case Opening:
		lines = []Line{account(entry.AccountID, amount), equity(-amount)}
	case Income:
		lines = []Line{account(entry.AccountID, amount), category(entry.CategoryID, -amount)}
	case Expense:
		lines = []Line{account(entry.AccountID, -cost), category(entry.CategoryID, amount)}
	case Transfer:
		lines = []Line{account(entry.AccountID, -cost), account(entry.ToAccountID, amount)}
	case FoundMoney:
		lines = []Line{account(entry.AccountID, amount), category(system.unexplainedIn, -amount)}
	case MissingMoney:
		lines = []Line{account(entry.AccountID, -amount), category(system.unexplainedOut, amount)}
	case InvestmentPaid:
		lines = []Line{account(entry.AccountID, -cost), investment(amount)}
	case InvestmentBefore:
		lines = []Line{investment(amount), equity(-amount)}
	case InvestmentReturn:
		lines = []Line{account(entry.AccountID, amount), investment(-amount)}
	case Lend, RepaidByMe:
		lines = []Line{account(entry.AccountID, -cost), debt(amount)}
	case Borrow, RepaidToMe:
		lines = []Line{account(entry.AccountID, amount), debt(-amount)}
	case LentBefore:
		lines = []Line{debt(amount), equity(-amount)}
	case BorrowedBefore:
		lines = []Line{debt(-amount), equity(amount)}
	default:
		return nil, fmt.Errorf("ledger: unknown kind %q", entry.Kind)
	}
	if entry.Fee > 0 {
		if !entry.Kind.mayHaveFee() {
			return nil, fmt.Errorf("ledger: %s cannot have a fee", entry.Kind)
		}
		lines = append(lines, category(system.fees, entry.Fee))
	}
	return lines, nil
}
