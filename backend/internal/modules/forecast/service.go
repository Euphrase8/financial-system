package forecast

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/planning"
	"financial-system/backend/internal/modules/wealth"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/once"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const maxSaved = 50

// longAgo is before every plan, so that late items of any month are found.
var longAgo = time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)

type Service struct {
	db     *gorm.DB
	ledger *ledger.Service
	plans  *planning.Service
	wealth *wealth.Service
	now    func() time.Time
}

func NewService(db *gorm.DB, money *ledger.Service, plans *planning.Service, belongings *wealth.Service) *Service {
	return &Service{db: db, ledger: money, plans: plans, wealth: belongings, now: time.Now}
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

func (s *Service) read(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, false, fn)
}

func (s *Service) write(ctx context.Context, userID string, fn func(tx *gorm.DB) error) error {
	return database.InUserTx(ctx, s.db, userID, true, fn)
}

func dayText(day time.Time) string { return day.Format(time.DateOnly) }

// outlook is everything that is known about the coming year.
type outlook struct {
	input    Input
	basis    Basis
	accounts []ledger.AccountResponse
	location *time.Location
}

// look gathers the figures of every module at one moment.
func (s *Service) look(ctx context.Context, tx *gorm.DB) (outlook, error) {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return outlook{}, err
	}
	location, err := settings.Location()
	if err != nil {
		return outlook{}, fmt.Errorf("load time zone: %w", err)
	}
	today := calendar.Today(s.now(), location)
	until := today.AddDate(0, 0, SearchDays+CheckDays)
	accounts, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return outlook{}, err
	}
	daily, err := s.plans.DailyUse(ctx, tx)
	if err != nil {
		return outlook{}, err
	}
	planned, err := s.plans.Events(ctx, tx, longAgo, until)
	if err != nil {
		return outlook{}, err
	}
	reserved, err := s.wealth.Events(ctx, tx, today, until)
	if err != nil {
		return outlook{}, err
	}
	overdue, err := s.wealth.Owed(ctx, tx, longAgo, today)
	if err != nil {
		return outlook{}, err
	}

	in := Input{Today: today, DailyUse: wholeShillings(daily.Prediction), Emergency: settings.EmergencyMinimum}
	basis := Basis{LateBills: []Money{}, LateIncome: []Money{}, PossibleIncome: []Money{}}
	for _, account := range accounts {
		in.Free += account.Free
	}
	for _, one := range planned {
		money := Money{On: dayText(one.On), Title: one.Title, Amount: one.Amount}
		late := !one.On.After(today)
		switch {
		case !one.Confirmed:
			basis.PossibleIncome = append(basis.PossibleIncome, money)
			continue
		case late && one.Amount > 0:
			basis.LateIncome = append(basis.LateIncome, money)
			continue
		case late:
			basis.LateBills = append(basis.LateBills, money)
			one.On = today
		case one.Amount > 0 && basis.NextIncome == nil:
			basis.NextIncome = &money
		}
		in.Events = append(in.Events, Event{On: one.On, Title: one.Title, Amount: one.Amount})
	}
	for _, one := range overdue {
		basis.LateBills = append(basis.LateBills, Money{On: dayText(one.On), Title: one.Title, Amount: one.Amount})
		in.Events = append(in.Events, Event{On: today, Title: one.Title, Amount: one.Amount})
	}
	for _, one := range reserved {
		in.Events = append(in.Events, Event{On: one.On, Title: one.Title, Amount: one.Amount})
	}
	SortEvents(in.Events)

	year := Series(in, SearchDays)
	basis.Today, basis.Free, basis.DailyUse, basis.Emergency = dayText(today), in.Free, in.DailyUse, in.Emergency
	basis.MonthlyChange = (year[SearchDays].Free - year[0].Free) / 12
	return outlook{input: in, basis: basis, accounts: accounts, location: location}, nil
}

// wholeShillings rounds an average up, so predictions carry no cents of their own.
func wholeShillings(amount int64) int64 { return (amount + 99) / 100 * 100 }

// possibleUntil keeps the possible income that could matter up to a day.
func (o outlook) possibleUntil(last time.Time) Basis {
	basis := o.basis
	basis.PossibleIncome = slices.DeleteFunc(slices.Clone(basis.PossibleIncome), func(one Money) bool { return one.On > dayText(last) })
	return basis
}

// Forecast is the expected free money for the next days.
func (s *Service) Forecast(ctx context.Context, userID string, days int) (view ForecastResponse, err error) {
	ctx = once.Remember(ctx)
	var month time.Time
	var predicted *int64
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		if view, err = s.Outlook(ctx, tx, days); err != nil {
			return err
		}
		today, _ := request.Day(view.Today)
		month = calendar.Month(today)
		seen, err := s.look(ctx, tx)
		if err != nil {
			return err
		}
		if view.LastMonth, err = s.lastMonth(ctx, tx, today, seen.location); err != nil {
			return err
		}
		found, err := snapshot(tx, month)
		if err != nil || found != nil {
			return err
		}
		end := int(month.AddDate(0, 1, -1).Sub(today).Hours() / 24)
		free := Series(seen.input, end)[end].Free
		predicted = &free
		return nil
	})
	if err != nil || predicted == nil {
		return view, err
	}
	// The first prediction of the month is kept, to compare with what happens.
	return view, s.write(ctx, userID, func(tx *gorm.DB) error { return insertSnapshot(tx, userID, month, *predicted, s.now()) })
}

// Outlook answers inside the transaction of another module, so that all figures agree.
func (s *Service) Outlook(ctx context.Context, tx *gorm.DB, days int) (ForecastResponse, error) {
	tx = tx.WithContext(ctx)
	seen, err := s.look(ctx, tx)
	if err != nil {
		return ForecastResponse{}, err
	}
	in := seen.input
	last := in.Today.AddDate(0, 0, days)
	points := Series(in, max(days, CheckDays))
	lowest := lowestFrom(points, 0, CheckDays)
	view := ForecastResponse{
		Basis: seen.possibleUntil(last), MaxNow: max(0, lowest.Free-in.Emergency), Lowest: DayFree{On: dayText(lowest.On), Free: lowest.Free},
		Series: make([]DayFree, days+1), Events: []Money{},
	}
	for i, point := range points[:days+1] {
		view.Series[i] = DayFree{On: dayText(point.On), Free: point.Free}
	}
	for _, event := range in.Events {
		if !event.On.After(last) {
			view.Events = append(view.Events, Money{On: dayText(event.On), Title: event.Title, Amount: event.Amount})
		}
	}
	return view, nil
}

// lastMonth finds what was free when the last month ended, and what was expected.
func (s *Service) lastMonth(ctx context.Context, tx *gorm.DB, today time.Time, location *time.Location) (*LastMonth, error) {
	month := calendar.Month(today).AddDate(0, -1, 0)
	found, err := snapshot(tx, month)
	if err != nil || found == nil {
		return nil, err
	}
	end := time.Date(today.Year(), today.Month(), 1, 0, 0, 0, 0, location).Add(-time.Microsecond)
	accounts, err := s.ledger.Accounts(ctx, tx, &end)
	if err != nil {
		return nil, err
	}
	aside, err := s.wealth.SetAsideAt(ctx, tx, end)
	if err != nil {
		return nil, err
	}
	actual := -aside
	for _, account := range accounts {
		actual += account.Balance
	}
	return &LastMonth{Month: month.Format("2006-01"), Predicted: found.PredictedEnd, Actual: actual, MadeAt: found.MadeAt}, nil
}

// Check answers "Can I buy this?" and stores nothing.
func (s *Service) Check(ctx context.Context, userID string, req CheckRequest) (view CheckResponse, err error) {
	ctx = once.Remember(ctx)
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		seen, err := s.look(ctx, tx)
		if err != nil {
			return err
		}
		view, _, err = seen.answer(req, request.Fields{})
		return err
	})
	return view, err
}

func (o outlook) answer(req CheckRequest, fields request.Fields) (CheckResponse, Purchase, error) {
	title, purchase := req.purchase(fields, o.input.Today)
	if err := fields.Err(); err != nil {
		return CheckResponse{}, purchase, err
	}
	result, err := Check(o.input, purchase)
	if err != nil {
		return CheckResponse{}, purchase, err
	}
	low := lowestFrom(result.Without, 0, len(result.Without)-1)
	view := CheckResponse{
		Basis: o.possibleUntil(purchase.TargetOn), Title: title, Amount: purchase.Amount, Fee: purchase.Fee, BuyOn: dayText(purchase.BuyOn),
		Verdict:       result.Verdict,
		Target:        Target{On: dayText(purchase.TargetOn), Without: result.TargetWithout, With: result.TargetWith},
		Lowest:        DayFree{On: dayText(result.Lowest.On), Free: result.Lowest.Free},
		LowestWithout: DayFree{On: dayText(low.On), Free: low.Free},
		MaxNow:        result.MaxOnBuyDay, FirstSafeOn: optionalDay(result.FirstSafeOn), Series: make([]SeriesPoint, len(result.With)),
	}
	for i, point := range result.Without {
		view.Series[i] = SeriesPoint{On: dayText(point.On), Without: point.Free, With: result.With[i].Free}
	}
	view.Accounts, view.Transfers = payFrom(o.accounts, purchase.Amount+purchase.Fee)
	return view, purchase, nil
}

func optionalDay(day *time.Time) *string {
	if day == nil {
		return nil
	}
	text := dayText(*day)
	return &text
}

// payFrom orders the accounts by free money. When none has enough alone, it names the
// transfers into the fullest one that would make it possible.
func payFrom(accounts []ledger.AccountResponse, cost int64) ([]PayingAccount, []Transfer) {
	paying, transfers := []PayingAccount{}, []Transfer{}
	for _, one := range accounts {
		if one.ArchivedAt == nil {
			paying = append(paying, PayingAccount{ID: one.ID, Name: one.Name, Free: one.Free, Enough: one.Free >= cost})
		}
	}
	slices.SortStableFunc(paying, func(a, b PayingAccount) int { return cmp.Compare(b.Free, a.Free) })
	if len(paying) == 0 || paying[0].Enough {
		return paying, transfers
	}
	to := paying[0]
	missing := cost - to.Free
	for _, from := range paying[1:] {
		if from.Free <= 0 || missing <= 0 {
			break
		}
		amount := min(from.Free, missing)
		transfers = append(transfers, Transfer{FromID: from.ID, From: from.Name, ToID: to.ID, To: to.Name, Amount: amount})
		missing -= amount
	}
	if missing > 0 {
		return paying, []Transfer{}
	}
	return paying, transfers
}

// Save keeps a question, so the list can say when it becomes safe.
func (s *Service) Save(ctx context.Context, userID string, req SaveRequest) (view SavedCheck, created bool, err error) {
	err = s.write(ctx, userID, func(tx *gorm.DB) error {
		seen, err := s.look(ctx, tx)
		if err != nil {
			return err
		}
		fields := request.Fields{}
		fields.ClientID(req.ClientID)
		answer, purchase, err := seen.answer(req.CheckRequest, fields)
		if err != nil {
			return err
		}
		kept, err := savedChecks(tx)
		if err != nil {
			return err
		}
		if len(kept) >= maxSaved && !slices.ContainsFunc(kept, func(one savedCheck) bool { return one.ID == req.ClientID }) {
			return response.Conflict("The list is full. Remove a question first.")
		}
		if created, err = insertCheck(tx, userID, req.ClientID, answer, purchase); err != nil {
			return err
		}
		list, err := s.saved(tx, seen)
		if err != nil {
			return err
		}
		at := slices.IndexFunc(list, func(one SavedCheck) bool { return one.ID == req.ClientID })
		if at < 0 {
			return response.ErrNotFound
		}
		view = list[at]
		return nil
	})
	return view, created, err
}

// Saved lists the kept questions with the answer as it looks today.
func (s *Service) Saved(ctx context.Context, userID string) (list []SavedCheck, err error) {
	ctx = once.Remember(ctx)
	err = s.read(ctx, userID, func(tx *gorm.DB) error {
		seen, err := s.look(ctx, tx)
		if err != nil {
			return err
		}
		list, err = s.saved(tx, seen)
		return err
	})
	return list, err
}

func (s *Service) saved(tx *gorm.DB, seen outlook) ([]SavedCheck, error) {
	rows, err := savedChecks(tx)
	if err != nil {
		return nil, err
	}
	list := make([]SavedCheck, len(rows))
	for i, row := range rows {
		today := seen.input.Today
		now, err := Check(seen.input, Purchase{Amount: row.Amount, Fee: row.Fee, BuyOn: today, TargetOn: today})
		if err != nil {
			return nil, fmt.Errorf("check again: %w", err)
		}
		list[i] = SavedCheck{
			ID: row.ID, Title: row.Title, Amount: row.Amount, Fee: row.Fee, BuyOn: dayText(row.BuyOn), TargetOn: dayText(row.TargetOn),
			Verdict: row.Verdict, BalanceOnTarget: row.BalanceOnTarget, FirstSafeOn: optionalDay(row.FirstSafeOn), CreatedAt: row.CreatedAt,
			VerdictToday: now.Verdict, SafeFrom: optionalDay(now.FirstSafeOn),
		}
	}
	return list, nil
}

func (s *Service) Remove(ctx context.Context, userID, id string) error {
	return s.write(ctx, userID, func(tx *gorm.DB) error { return deleteCheck(tx, id) })
}

// Export gives the person all their forecast rows.
func (s *Service) Export(ctx context.Context, tx *gorm.DB) (any, error) {
	file := map[string][]map[string]any{}
	for name, query := range map[string]string{
		"checks":      "SELECT " + checkColumns + " FROM purchase_checks ORDER BY created_at, id",
		"predictions": "SELECT month, predicted_end, made_at FROM forecast_snapshots ORDER BY month",
	} {
		rows := []map[string]any{}
		if err := tx.WithContext(ctx).Raw(query).Scan(&rows).Error; err != nil {
			return nil, fmt.Errorf("export %s: %w", name, err)
		}
		file[name] = rows
	}
	return file, nil
}
