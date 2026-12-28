package wealth

import (
	"slices"
	"time"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/request"
)

var investmentKinds = []string{"land", "house", "car", "business", "shares", "other"}

type CreateGoalRequest struct {
	ClientID string `json:"client_id"`
	Name     string `json:"name"`
	Target   int64  `json:"target"` // 0 is none
	TargetOn string `json:"target_on"`
}

type UpdateGoalRequest struct {
	Name     *string `json:"name"`
	Target   *int64  `json:"target"`
	TargetOn *string `json:"target_on"`
	Archived *bool   `json:"archived"`
}

type CreateInvestmentRequest struct {
	ClientID string `json:"client_id"`
	Title    string `json:"title"`
	Kind     string `json:"kind"`
	Target   int64  `json:"target"`
	Note     string `json:"note"`
}

type UpdateInvestmentRequest struct {
	Title    *string `json:"title"`
	Kind     *string `json:"kind"`
	Target   *int64  `json:"target"`
	Note     *string `json:"note"`
	Archived *bool   `json:"archived"`
}

type CreateDebtRequest struct {
	ClientID  string `json:"client_id"`
	Person    string `json:"person"`
	Direction string `json:"direction"`
	DueOn     string `json:"due_on"`
	Note      string `json:"note"`
	PaymentFields
}

type UpdateDebtRequest struct {
	Person   *string `json:"person"`
	DueOn    *string `json:"due_on"`
	Note     *string `json:"note"`
	Archived *bool   `json:"archived"`
}

// PaymentFields say how money moved. Before means that it happened before the system
// existed, so no account changes.
type PaymentFields struct {
	Amount     int64     `json:"amount"`
	Fee        int64     `json:"fee"`
	AccountID  string    `json:"account_id"`
	Before     bool      `json:"before"`
	OccurredAt time.Time `json:"occurred_at"`
	Reference  string    `json:"reference"`
}

type PaymentRequest struct {
	ClientID string `json:"client_id"`
	Note     string `json:"note"`
	PaymentFields
}

// entry gives what every payment shares. The ledger checks the rest.
func (r PaymentFields) entry(clientID, note string, kind ledger.Kind) ledger.Entry {
	return ledger.Entry{
		ClientID: clientID, Kind: kind, Amount: r.Amount, Fee: r.Fee, AccountID: r.AccountID,
		OccurredAt: r.OccurredAt, Reference: r.Reference, Note: note,
	}
}

// check refuses a contradiction that the ledger cannot see.
func (r PaymentFields) check(fields request.Fields) {
	if r.Before && (r.AccountID != "" || r.Reference != "") {
		fields.Add("account_id", "Money from before the system existed has no account")
	}
}

// MoveRequest sets money aside, or releases it when the amount is below zero.
type MoveRequest struct {
	ClientID  string `json:"client_id"`
	AccountID string `json:"account_id"`
	Amount    int64  `json:"amount"`
	Note      string `json:"note"`
}

type ValuationRequest struct {
	ValuedOn string `json:"valued_on"`
	Value    int64  `json:"value"`
}

type StepRequest struct {
	GoalID       string `json:"goal_id"`
	InvestmentID string `json:"investment_id"`
	Mode         string `json:"mode"`
	Value        int64  `json:"value"` // minor units, or hundredths of a percent
}

type RulesRequest struct {
	AppliesTo string        `json:"applies_to"`
	Steps     []StepRequest `json:"steps"`
}

type PreviewRequest struct {
	AppliesTo string `json:"applies_to"`
	Amount    int64  `json:"amount"`
}

func checkAppliesTo(fields request.Fields, value string) {
	if value != "salary" && value != "income" {
		fields.Add("applies_to", "Choose salary or income")
	}
}

func (r RulesRequest) steps() ([]Step, error) {
	fields := request.Fields{}
	checkAppliesTo(fields, r.AppliesTo)
	if len(r.Steps) > 20 {
		fields.Add("steps", "Use 20 steps or fewer")
	}
	steps, seen, percents := []Step{}, map[string]bool{}, int64(0)
	for _, one := range r.Steps {
		id := one.GoalID + one.InvestmentID
		if (one.GoalID == "") == (one.InvestmentID == "") || !request.IsID(id) || seen[id] {
			fields.Add("steps", "Choose each goal or investment once")
			break
		}
		seen[id] = true
		made := Step{Pot: goalPot(id), AppliesTo: r.AppliesTo, Mode: one.Mode, Value: one.Value}
		if one.InvestmentID != "" {
			made.Pot = investmentPot(id)
		}
		switch {
		case one.Mode != fixed && one.Mode != percent:
			fields.Add("steps", "Choose an amount or a percent")
		case one.Value <= 0 || one.Value > request.MaxAmount:
			fields.Add("steps", "Type how much each step sets aside")
		case one.Mode == percent:
			percents += min(one.Value, 10_001)
		}
		steps = append(steps, made)
	}
	if percents > 10_000 {
		fields.Add("steps", "The percents are more than 100 together")
	}
	return steps, fields.Err()
}

func optionalDay(fields request.Fields, name, value string) *time.Time {
	if value == "" {
		return nil
	}
	day, ok := request.Day(value)
	if !ok {
		fields.Add(name, "Choose a valid day")
	}
	return &day
}

func optionalTarget(fields request.Fields, value int64) *int64 {
	if value == 0 {
		return nil
	}
	fields.Amount("target", value)
	return &value
}

func checkKind(fields request.Fields, kind string) {
	if !slices.Contains(investmentKinds, kind) {
		fields.Add("kind", "Choose a kind from the list")
	}
}

// Held is what one account holds for a goal or an investment.
type Held struct {
	AccountID string `json:"account_id"`
	Name      string `json:"name"`
	Amount    int64  `json:"amount"`
}

type GoalResponse struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Target     *int64     `json:"target"`
	TargetOn   *string    `json:"target_on"`
	ArchivedAt *time.Time `json:"archived_at"`
	Held       int64      `json:"held"`
	Accounts   []Held     `json:"accounts"`
	FinishOn   *string    `json:"finish_on"` // by the salary rule; nil when it cannot be told
	Moves      []Move     `json:"moves,omitempty"`
}

type InvestmentResponse struct {
	ID         string           `json:"id"`
	Title      string           `json:"title"`
	Kind       string           `json:"kind"`
	Target     *int64           `json:"target"`
	Note       string           `json:"note"`
	ArchivedAt *time.Time       `json:"archived_at"`
	PaidIn     int64            `json:"paid_in"`
	MoneyBack  int64            `json:"money_back"`
	SetAside   int64            `json:"set_aside"`
	Accounts   []Held           `json:"accounts"`
	Value      int64            `json:"value"`     // the latest valuation, or what is still in it
	ValuedOn   *string          `json:"valued_on"` // nil without a valuation
	Left       *int64           `json:"left"`      // to the target
	Valuations []ValuationPoint `json:"valuations,omitempty"`
	Moves      []Move           `json:"moves,omitempty"`
}

type ValuationPoint struct {
	ValuedOn string `json:"valued_on"`
	Value    int64  `json:"value"`
}

// Move is one change of what is set aside, with the entry it came from.
type Move struct {
	Amount      int64                       `json:"amount"`
	OccurredAt  time.Time                   `json:"occurred_at"`
	Account     ledger.Named                `json:"account"`
	Note        string                      `json:"note"`
	Transaction *ledger.TransactionResponse `json:"transaction"`
}

type DebtResponse struct {
	ID          string     `json:"id"`
	Person      string     `json:"person"`
	Direction   string     `json:"direction"`
	DueOn       *string    `json:"due_on"`
	Note        string     `json:"note"`
	ArchivedAt  *time.Time `json:"archived_at"`
	Amount      int64      `json:"amount"`
	Repaid      int64      `json:"repaid"`
	Outstanding int64      `json:"outstanding"`
}

type StepResponse struct {
	GoalID       *string `json:"goal_id"`
	InvestmentID *string `json:"investment_id"`
	Name         string  `json:"name"`
	Mode         string  `json:"mode"`
	Value        int64   `json:"value"`
}

type RulesResponse struct {
	Salary []StepResponse `json:"salary"`
	Income []StepResponse `json:"income"`
}

type ShareResponse struct {
	GoalID       *string `json:"goal_id"`
	InvestmentID *string `json:"investment_id"`
	Name         string  `json:"name"`
	Amount       int64   `json:"amount"`
}

func dayText(day *time.Time) *string {
	if day == nil {
		return nil
	}
	text := day.Format(time.DateOnly)
	return &text
}
