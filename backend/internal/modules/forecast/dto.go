package forecast

import (
	"time"

	"financial-system/backend/internal/platform/request"
)

type CheckRequest struct {
	Title    string `json:"title"`
	Amount   int64  `json:"amount"`
	Fee      int64  `json:"fee"`
	BuyOn    string `json:"buy_on"`    // today when empty
	TargetOn string `json:"target_on"` // the buy day when empty
}

// SaveRequest keeps a question on the list. The device's client_id is its ID.
type SaveRequest struct {
	ClientID string `json:"client_id"`
	CheckRequest
}

func (r CheckRequest) purchase(fields request.Fields, today time.Time) (title string, p Purchase) {
	title = fields.Text("title", r.Title, 1, 100)
	fields.Amount("amount", r.Amount)
	fields.NotNegative("fee", r.Fee)
	p = Purchase{Amount: r.Amount, Fee: r.Fee, BuyOn: today}
	last := today.AddDate(0, 0, SearchDays)
	read := func(name, value string, first time.Time, early string) time.Time {
		if value == "" {
			return first
		}
		day, ok := request.Day(value)
		switch {
		case !ok:
			fields.Add(name, "Choose a valid day")
		case day.Before(first):
			fields.Add(name, early)
		case day.After(last):
			fields.Add(name, "Choose a day within one year")
		}
		return day
	}
	p.BuyOn = read("buy_on", r.BuyOn, today, "This day is over")
	p.TargetOn = read("target_on", r.TargetOn, p.BuyOn, "Choose the buy day or a later day")
	return title, p
}

// Money is one dated amount with its name.
type Money struct {
	On     string `json:"on"`
	Title  string `json:"title"`
	Amount int64  `json:"amount"` // minus goes out
}

type DayFree struct {
	On   string `json:"on"`
	Free int64  `json:"free"`
}

// Basis is what every answer stands on.
type Basis struct {
	Today          string  `json:"today"`
	Free           int64   `json:"free"` // now, without what is set aside
	DailyUse       int64   `json:"daily_use"`
	Emergency      int64   `json:"emergency"`
	LateBills      []Money `json:"late_bills"`      // due today or earlier, counted today
	LateIncome     []Money `json:"late_income"`     // due today or earlier and not recorded, not counted
	PossibleIncome []Money `json:"possible_income"` // not confirmed, not counted
	NextIncome     *Money  `json:"next_income"`
	MonthlyChange  int64   `json:"monthly_change"` // average over the next year
}

type ForecastResponse struct {
	Basis
	MaxNow    int64      `json:"max_now"` // the most that can be spent today and stay safe
	Lowest    DayFree    `json:"lowest"`
	Series    []DayFree  `json:"series"`
	Events    []Money    `json:"events"`
	LastMonth *LastMonth `json:"last_month"`
}

// LastMonth compares the first prediction of a month with what happened.
type LastMonth struct {
	Month     string    `json:"month"`
	Predicted int64     `json:"predicted"`
	Actual    int64     `json:"actual"`
	MadeAt    time.Time `json:"made_at"`
}

type Target struct {
	On      string `json:"on"`
	Without int64  `json:"without"`
	With    int64  `json:"with"`
}

type PayingAccount struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Free   int64  `json:"free"`
	Enough bool   `json:"enough"`
}

// Transfer is money to move first, when no account can pay alone.
type Transfer struct {
	FromID string `json:"from_id"`
	From   string `json:"from"`
	ToID   string `json:"to_id"`
	To     string `json:"to"`
	Amount int64  `json:"amount"`
}

type SeriesPoint struct {
	On      string `json:"on"`
	Without int64  `json:"without"`
	With    int64  `json:"with"`
}

type CheckResponse struct {
	Basis
	Title         string          `json:"title"`
	Amount        int64           `json:"amount"`
	Fee           int64           `json:"fee"`
	BuyOn         string          `json:"buy_on"`
	Verdict       Verdict         `json:"verdict"`
	Target        Target          `json:"target"`
	Lowest        DayFree         `json:"lowest"`
	LowestWithout DayFree         `json:"lowest_without"` // below the minimum: the plan is short even without buying
	MaxNow        int64           `json:"max_now"`        // on the buy day, after the fee
	FirstSafeOn   *string         `json:"first_safe_on"`
	Accounts      []PayingAccount `json:"accounts"`
	Transfers     []Transfer      `json:"transfers"`
	Series        []SeriesPoint   `json:"series"`
}

// SavedCheck is a question that the person kept, with the answer of then and of now.
type SavedCheck struct {
	ID              string    `json:"id"`
	Title           string    `json:"title"`
	Amount          int64     `json:"amount"`
	Fee             int64     `json:"fee"`
	BuyOn           string    `json:"buy_on"`
	TargetOn        string    `json:"target_on"`
	Verdict         Verdict   `json:"verdict"`
	BalanceOnTarget int64     `json:"balance_on_target"`
	FirstSafeOn     *string   `json:"first_safe_on"`
	CreatedAt       time.Time `json:"created_at"`
	VerdictToday    Verdict   `json:"verdict_today"` // when it is bought today
	SafeFrom        *string   `json:"safe_from"`     // the first safe day as it looks now
}
