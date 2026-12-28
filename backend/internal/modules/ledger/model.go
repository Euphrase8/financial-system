// Package ledger owns money accounts, categories, transactions, transfers, fees, corrections and balance checks.
package ledger

import "time"

// Kind is what happened. Several kinds share one stored type.
type Kind string

const (
	Opening          Kind = "opening"
	Income           Kind = "income"
	Expense          Kind = "expense"
	Transfer         Kind = "transfer"
	FoundMoney       Kind = "found"   // unexplained money that is really there
	MissingMoney     Kind = "missing" // unexplained money that is not there
	InvestmentPaid   Kind = "investment_paid"
	InvestmentBefore Kind = "investment_before" // paid before the system existed
	InvestmentReturn Kind = "investment_return"
	Lend             Kind = "lend"
	Borrow           Kind = "borrow"
	RepaidToMe       Kind = "repaid_to_me"
	RepaidByMe       Kind = "repaid_by_me"
)

var storedType = map[Kind]string{
	Opening: "opening", Income: "income", Expense: "expense", Transfer: "transfer",
	FoundMoney: "adjustment", MissingMoney: "adjustment",
	InvestmentPaid: "investment", InvestmentBefore: "investment", InvestmentReturn: "investment",
	Lend: "debt", Borrow: "debt", RepaidToMe: "debt", RepaidByMe: "debt",
}

const typeReversal = "reversal"

// Entry is one thing that happened to money. Amounts are minor units.
type Entry struct {
	ClientID     string
	Kind         Kind
	Amount       int64
	Fee          int64
	AccountID    string
	ToAccountID  string
	CategoryID   string
	InvestmentID string
	DebtID       string
	OccurredAt   time.Time
	Payee        string
	Note         string
	Reference    string
	ToReference  string
	Source       string
	PlanItemID   string // the planned bill or income that this entry settles
	Period       string // for this month, such as 2026-12
}

// Posted tells hooks and callers what was saved.
type Posted struct {
	ID    string
	Entry Entry
}

type Account struct {
	ID         string
	Name       string
	Kind       string
	Provider   string
	Position   int
	ArchivedAt *time.Time
	CreatedAt  time.Time
}

type Category struct {
	ID         string
	Name       string
	Direction  string
	IsDaily    bool
	SystemKey  *string
	ArchivedAt *time.Time
}

type transaction struct {
	ID         string
	Type       string
	OccurredAt time.Time
	Amount     int64
	Fee        int64
	Payee      string
	Note       string
	Source     string
	ClientID   string
	ReversesID *string
	VoidedAt   *time.Time
	CreatedAt  time.Time
}

// transactionColumns name every field of transaction, for queries on "transactions t".
const transactionColumns = "t.id, t.type, t.occurred_at, t.amount, t.fee, t.payee, t.note, t.source, t.client_id, t.reverses_id, t.voided_at, t.created_at"
