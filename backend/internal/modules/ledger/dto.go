package ledger

import (
	"regexp"
	"slices"
	"time"

	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

var (
	accountKinds     = []string{"mobile", "bank", "cash"}
	accountProviders = []string{"mpesa", "airtel", "selcom", "selcom_bank", "crdb", "nmb", "dtb", "cash", "other"}
	entrySources     = []string{"", "manual", "sms", "import", "receipt"}
)

var firstMoment = time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)

type CreateAccountRequest struct {
	ClientID       string `json:"client_id"`
	Name           string `json:"name"`
	Kind           string `json:"kind"`
	Provider       string `json:"provider"`
	NumberEnd      string `json:"number_end"` // last four digits, or empty
	OpeningBalance int64  `json:"opening_balance"`
	OpeningOn      string `json:"opening_on"` // the day tracking begins; today when empty
}

func (r *CreateAccountRequest) validate() error {
	fields := request.Fields{}
	fields.ClientID(r.ClientID)
	r.Name = fields.Text("name", r.Name, 1, 60)
	if !slices.Contains(accountKinds, r.Kind) {
		fields.Add("kind", "Choose mobile, bank or cash")
	}
	if !slices.Contains(accountProviders, r.Provider) {
		fields.Add("provider", "Choose a provider from the list")
	}
	checkNumberEnd(fields, r.NumberEnd)
	fields.NotNegative("opening_balance", r.OpeningBalance)
	if _, ok := request.Day(r.OpeningOn); r.OpeningOn != "" && !ok {
		fields.Add("opening_on", "Choose a valid day")
	}
	return fields.Err()
}

var fourDigits = regexp.MustCompile(`^[0-9]{4}$`)

// checkNumberEnd refuses more than four digits, so a full account number is never stored.
func checkNumberEnd(fields request.Fields, digits string) {
	if digits != "" && !fourDigits.MatchString(digits) {
		fields.Add("number_end", "Enter the last 4 digits only")
	}
}

type UpdateAccountRequest struct {
	Name      *string `json:"name"`
	NumberEnd *string `json:"number_end"`
	Position  *int    `json:"position"`
	Archived  *bool   `json:"archived"`
}

type CreateCategoryRequest struct {
	ClientID  string `json:"client_id"`
	Name      string `json:"name"`
	Direction string `json:"direction"`
	IsDaily   bool   `json:"is_daily"`
}

type UpdateCategoryRequest struct {
	Name     *string `json:"name"`
	IsDaily  *bool   `json:"is_daily"`
	Archived *bool   `json:"archived"`
}

type CheckRequest struct {
	ClientID  string     `json:"client_id"`
	Actual    int64      `json:"actual"`
	CheckedAt *time.Time `json:"checked_at"`
}

// ClientRequest is a write that needs nothing but its own ID.
type ClientRequest struct {
	ClientID string `json:"client_id"`
}

type EntryRequest struct {
	ClientID     string    `json:"client_id"`
	Type         string    `json:"type"`
	Amount       int64     `json:"amount"`
	Fee          int64     `json:"fee"`
	AccountID    string    `json:"account_id"`
	ToAccountID  string    `json:"to_account_id"`
	CategoryID   string    `json:"category_id"`
	OccurredAt   time.Time `json:"occurred_at"`
	Payee        string    `json:"payee"`
	Note         string    `json:"note"`
	Reference    string    `json:"reference"`
	ToReference  string    `json:"to_reference"`
	Source       string    `json:"source"`
	PlanItemID   string    `json:"plan_item_id"`
	Period       string    `json:"period"`
	MessageIDs   []string  `json:"message_ids"`
	Distribution []Share   `json:"distribution"`
}

func (r EntryRequest) entry() Entry {
	return Entry{
		ClientID: r.ClientID, Kind: Kind(r.Type), Amount: r.Amount, Fee: r.Fee,
		AccountID: r.AccountID, ToAccountID: r.ToAccountID, CategoryID: r.CategoryID,
		OccurredAt: r.OccurredAt, Payee: r.Payee, Note: r.Note,
		Reference: r.Reference, ToReference: r.ToReference, Source: r.Source,
		PlanItemID: r.PlanItemID, Period: r.Period, MessageIDs: r.MessageIDs, Distribution: r.Distribution,
	}
}

// validate trims the texts and checks everything that needs no database.
func (e *Entry) validate(now time.Time) error {
	fields := request.Fields{}
	fields.ClientID(e.ClientID)
	fields.Amount("amount", e.Amount)
	fields.NotNegative("fee", e.Fee)
	e.Payee = fields.Text("payee", e.Payee, 0, 200)
	e.Note = fields.Text("note", e.Note, 0, 500)
	e.Reference = fields.Text("reference", e.Reference, 0, 80)
	e.ToReference = fields.Text("to_reference", e.ToReference, 0, 80)
	switch {
	case e.OccurredAt.Before(firstMoment):
		fields.Add("occurred_at", "Choose a valid date")
	case e.OccurredAt.After(now.Add(24 * time.Hour)):
		fields.Add("occurred_at", "The date cannot be in the future")
	}

	if !e.Kind.withoutAccount() && !request.IsID(e.AccountID) {
		fields.Add("account_id", "Choose an account")
	}
	if e.Kind == Transfer {
		if !request.IsID(e.ToAccountID) {
			fields.Add("to_account_id", "Choose an account")
		} else if e.ToAccountID == e.AccountID {
			fields.Add("to_account_id", "Choose two different accounts")
		}
	} else {
		if e.ToAccountID != "" {
			fields.Add("to_account_id", "Only a transfer has a second account")
		}
		if e.ToReference != "" {
			fields.Add("to_reference", "Only a transfer has a second reference")
		}
	}
	if needsCategory := e.Kind == Income || e.Kind == Expense; needsCategory && !request.IsID(e.CategoryID) {
		fields.Add("category_id", "Choose a category")
	} else if !needsCategory && e.CategoryID != "" {
		fields.Add("category_id", "Only income and expenses have a category")
	}
	if e.Kind == Income && e.Fee > 0 {
		fields.Add("fee", "Income has no fee. Record the amount that arrived.")
	} else if e.Fee > 0 && !e.Kind.mayHaveFee() {
		fields.Add("fee", "This entry has no fee")
	}
	if len(e.MessageIDs) > 2 || slices.ContainsFunc(e.MessageIDs, func(id string) bool { return !request.IsID(id) }) {
		fields.Add("message_ids", "Choose one message, or the two of a transfer")
	}
	e.validatePlan(fields)
	e.validateDistribution(fields)
	return fields.Err()
}

func (e *Entry) validatePlan(fields request.Fields) {
	if e.PlanItemID == "" && e.Period == "" {
		return
	}
	if !request.IsID(e.PlanItemID) {
		fields.Add("plan_item_id", "Choose a planned item")
	} else if e.Kind != Income && e.Kind != Expense {
		fields.Add("plan_item_id", "Only income and expenses settle a plan")
	}
	if _, ok := request.Month(e.Period); !ok {
		fields.Add("period", "Choose a month")
	}
}

func (e *Entry) validateDistribution(fields request.Fields) {
	if len(e.Distribution) == 0 {
		return
	}
	left, seen := e.Amount, map[string]bool{}
	for _, share := range e.Distribution {
		id := share.GoalID + share.InvestmentID
		if (share.GoalID == "") == (share.InvestmentID == "") || !request.IsID(id) || seen[id] {
			fields.Add("distribution", "Choose each goal or investment once")
			return
		}
		seen[id] = true
		if share.Amount <= 0 || share.Amount > left {
			fields.Add("distribution", "This sets aside more than the income")
			return
		}
		left -= share.Amount
	}
	if e.Kind != Income {
		fields.Add("distribution", "Only income can be distributed")
	}
}

type AccountResponse struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Kind       string         `json:"kind"`
	Provider   string         `json:"provider"`
	NumberEnd  string         `json:"number_end"`
	Position   int            `json:"position"`
	ArchivedAt *time.Time     `json:"archived_at"`
	Balance    int64          `json:"balance"`
	SetAside   int64          `json:"set_aside"`
	Free       int64          `json:"free"`
	LastCheck  *CheckResponse `json:"last_check"`
}

type CheckResponse struct {
	ID         string    `json:"id"`
	Actual     int64     `json:"actual"`
	Balance    int64     `json:"balance"` // what the records said at that moment
	Difference int64     `json:"difference"`
	CheckedAt  time.Time `json:"checked_at"`
}

type CategoryResponse struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Direction  string     `json:"direction"`
	IsDaily    bool       `json:"is_daily"`
	System     bool       `json:"system"`
	ArchivedAt *time.Time `json:"archived_at"`
}

func toCategoryResponse(category Category) CategoryResponse {
	return CategoryResponse{
		ID: category.ID, Name: category.Name, Direction: category.Direction,
		IsDaily: category.IsDaily, System: category.SystemKey != nil, ArchivedAt: category.ArchivedAt,
	}
}

type Named struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type TransactionResponse struct {
	ID          string     `json:"id"`
	Type        string     `json:"type"`
	OccurredAt  time.Time  `json:"occurred_at"`
	Amount      int64      `json:"amount"`
	Fee         int64      `json:"fee"`
	Change      int64      `json:"change"` // to all accounts together, or to the filtered account
	Balance     *int64     `json:"balance,omitempty"`
	Account     *Named     `json:"account"`
	ToAccount   *Named     `json:"to_account"`
	Category    *Named     `json:"category"`
	Payee       string     `json:"payee"`
	Note        string     `json:"note"`
	Reference   string     `json:"reference"`
	ToReference string     `json:"to_reference"`
	Source      string     `json:"source"`
	ReversesID  *string    `json:"reverses_id"`
	VoidedAt    *time.Time `json:"voided_at"`
	CreatedAt   time.Time  `json:"created_at"`
}

type DayTotal struct {
	On     string `json:"on"`
	Change int64  `json:"change"`
}

type ListResponse struct {
	Data  []TransactionResponse `json:"data"`
	Days  []DayTotal            `json:"days"` // whole days, also when a page ends inside one
	Total int64                 `json:"total"`
	Page  int                   `json:"page"`
	Limit int                   `json:"limit"`
}

func fieldConflict(field, message string) error {
	conflict := response.Conflict(message)
	conflict.Fields = map[string]string{field: message}
	return conflict
}
