package dashboard

import (
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/forecast"
	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/modules/wealth"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/request"
)

// daysAhead is how far bills are listed when no income is planned.
const daysAhead = 30

type Service struct {
	db       *gorm.DB
	ledger   *ledger.Service
	plans    *planning.Service
	wealth   *wealth.Service
	forecast *forecast.Service
	now      func() time.Time
}

func NewService(db *gorm.DB, money *ledger.Service, plans *planning.Service, belongings *wealth.Service, future *forecast.Service) *Service {
	return &Service{db: db, ledger: money, plans: plans, wealth: belongings, forecast: future, now: time.Now}
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

// Home reads every figure in one transaction, so they agree with each other.
func (s *Service) Home(ctx context.Context, userID string) (view HomeResponse, err error) {
	ctx = once.Remember(ctx)
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		view, err = s.home(ctx, tx)
		return err
	})
	return view, err
}

func (s *Service) home(ctx context.Context, tx *gorm.DB) (HomeResponse, error) {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return HomeResponse{}, err
	}
	location, err := settings.Location()
	if err != nil {
		return HomeResponse{}, fmt.Errorf("load time zone: %w", err)
	}
	ahead, err := s.forecast.Outlook(ctx, tx, daysAhead)
	if err != nil {
		return HomeResponse{}, err
	}
	accounts, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return HomeResponse{}, err
	}
	daily, err := s.plans.DailyUse(ctx, tx)
	if err != nil {
		return HomeResponse{}, err
	}
	today, _ := request.Day(ahead.Today)
	until, payday := today.AddDate(0, 0, daysAhead), (*Payday)(nil)
	if next := ahead.NextIncome; next != nil {
		on, _ := request.Day(next.On)
		until = on.AddDate(0, 0, -1)
		payday = &Payday{On: next.On, Days: int(on.Sub(today).Hours() / 24), Title: next.Title, Amount: next.Amount}
	}
	open, err := s.plans.Open(ctx, tx, until)
	if err != nil {
		return HomeResponse{}, err
	}
	month := calendar.Month(today)
	totals, err := s.ledger.Totals(ctx, tx, month, month.AddDate(0, 1, -1), location)
	if err != nil {
		return HomeResponse{}, err
	}
	goals, investments, err := s.wealth.Overview(ctx, tx)
	if err != nil {
		return HomeResponse{}, err
	}

	view := HomeResponse{
		Today: ahead.Today, FreeToSpend: ahead.MaxNow, Emergency: ahead.Emergency, Lowest: ahead.Lowest, Payday: payday,
		DailyLimit: daily.Limit, SpentToday: daily.SpentToday, LeftToday: daily.LeftToday,
		Bills: []planning.ItemResponse{}, Month: Month{Period: month.Format("2006-01"), PeriodTotals: totals},
		Accounts:    slices.DeleteFunc(accounts, func(one ledger.AccountResponse) bool { return one.ArchivedAt != nil && one.Balance == 0 }),
		Goals:       slices.DeleteFunc(goals, func(one wealth.GoalResponse) bool { return one.ArchivedAt != nil }),
		Investments: slices.DeleteFunc(investments, func(one wealth.InvestmentResponse) bool { return one.ArchivedAt != nil }),
	}
	for _, account := range accounts {
		view.Total += account.Balance
		view.SetAside += account.SetAside
	}
	for _, one := range open {
		if one.Kind == "bill" {
			view.Bills = append(view.Bills, one)
		}
	}
	view.Warnings = warnings(view, open)
	view.NextStep = nextStep(view, daily.RecordDays, ahead)
	return view, nil
}

// warnings lists what is wrong now, the most serious first.
func warnings(view HomeResponse, open []planning.ItemResponse) []Warning {
	list := []Warning{}
	for _, one := range view.Accounts {
		switch {
		case one.Balance < 0:
			list = append(list, Warning{Kind: belowZero, ID: one.ID, Title: one.Name, Amount: one.Balance})
		case one.Free < 0:
			list = append(list, Warning{Kind: akibaSpent, ID: one.ID, Title: one.Name, Amount: -one.Free})
		}
	}
	for _, one := range open {
		if one.Month.DueOn >= view.Today || !one.Confirmed {
			continue
		}
		kind := lateIncome
		if one.Kind == "bill" {
			kind = lateBill
		}
		list = append(list, Warning{Kind: kind, ID: one.ID, Title: one.Title, On: one.Month.DueOn, Amount: one.Amount})
	}
	for _, one := range view.Accounts {
		if check := one.LastCheck; check != nil && check.Difference != 0 {
			list = append(list, Warning{Kind: unexplained, ID: one.ID, Title: one.Name, On: check.CheckedAt.Format(time.DateOnly), Amount: check.Difference})
		}
	}
	if view.Lowest.Free < view.Emergency && view.Total > 0 {
		list = append(list, Warning{Kind: shortAhead, On: view.Lowest.On, Amount: view.Lowest.Free})
	}
	return list
}

// nextStep leads a new person to the first thing that is missing.
func nextStep(view HomeResponse, recordDays int, ahead forecast.ForecastResponse) *string {
	step := ""
	switch {
	case len(view.Accounts) == 0:
		step = stepAccount
	case view.Payday == nil && len(ahead.LateIncome) == 0 && len(ahead.PossibleIncome) == 0:
		step = stepSalary
	case view.DailyLimit == 0:
		step = stepLimit
	case recordDays == 0 && view.SpentToday == 0 && view.Month.Spent == 0 && view.Month.Income == 0:
		step = stepEntry
	case len(view.Bills) == 0 && !slices.ContainsFunc(ahead.Events, func(one forecast.Money) bool { return one.Amount < 0 }) && recordDays < daysAhead:
		step = stepBill
	default:
		return nil
	}
	return &step
}
