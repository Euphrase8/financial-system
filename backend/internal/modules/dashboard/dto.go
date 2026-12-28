package dashboard

import (
	"financial-system/backend/internal/modules/forecast"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/modules/wealth"
)

// Warning is something that needs the person. It exists only while it is true.
type Warning struct {
	Kind   string `json:"kind"`
	ID     string `json:"id"` // the account or planned item it is about
	Title  string `json:"title"`
	On     string `json:"on"` // when a day belongs to it
	Amount int64  `json:"amount"`
}

const (
	belowZero   = "below_zero"  // an account holds less than nothing
	akibaSpent  = "akiba_spent" // set-aside money is no longer in its account
	unexplained = "unexplained" // the last check did not match
	lateBill    = "late_bill"   // not paid on its day
	lateIncome  = "late_income" // not recorded on its day
	shortAhead  = "short_ahead" // the plan goes below the emergency minimum
)

// The next setup step of a new person.
const (
	stepAccount = "account"
	stepSalary  = "salary"
	stepLimit   = "daily_limit"
	stepBill    = "bill"
	stepEntry   = "entry"
)

type Payday struct {
	On     string `json:"on"`
	Days   int    `json:"days"`
	Title  string `json:"title"`
	Amount int64  `json:"amount"`
}

type Month struct {
	Period string `json:"period"`
	ledger.PeriodTotals
}

type HomeResponse struct {
	Today       string                      `json:"today"`
	FreeToSpend int64                       `json:"free_to_spend"` // the most that can be spent today and stay safe
	Total       int64                       `json:"total"`
	SetAside    int64                       `json:"set_aside"`
	Emergency   int64                       `json:"emergency"`
	DailyLimit  int64                       `json:"daily_limit"`
	SpentToday  int64                       `json:"spent_today"`
	LeftToday   *int64                      `json:"left_today"`
	Lowest      forecast.DayFree            `json:"lowest"`
	Warnings    []Warning                   `json:"warnings"`
	NextStep    *string                     `json:"next_step"`
	Payday      *Payday                     `json:"payday"`
	Bills       []planning.ItemResponse     `json:"bills"` // open ones until payday, late ones first
	Accounts    []ledger.AccountResponse    `json:"accounts"`
	Month       Month                       `json:"month"`
	Goals       []wealth.GoalResponse       `json:"goals"`
	Investments []wealth.InvestmentResponse `json:"investments"`
}
