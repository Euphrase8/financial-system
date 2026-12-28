package dashboard

import (
	"context"
	"fmt"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/calendar"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/response"
)

// Point is all money together at the end of a day.
type Point struct {
	On      string `json:"on"`
	Balance int64  `json:"balance"`
}

// Span is one column: a week or a month.
type Span struct {
	From   string `json:"from"`
	To     string `json:"to"`
	Income int64  `json:"income"`
	Spent  int64  `json:"spent"`
}

type AnalyticsResponse struct {
	From     string  `json:"from"`
	To       string  `json:"to"`
	Balances []Point `json:"balances"` // from the first entry on
	Spans    []Span  `json:"spans"`    // oldest first
	ledger.PeriodTotals
	// Before is the same number of days just before, or the same days a year earlier.
	// It is missing when the records do not reach back that far.
	Before *Before `json:"before"`
}

type Before struct {
	Income int64 `json:"income"`
	Spent  int64 `json:"spent"`
}

// window is a period with its columns and the period it is compared with.
type window struct {
	first, last, beforeFirst, beforeLast time.Time
	columns                              []time.Time // first days
	step                                 int         // days between points of the line
}

func windowOf(name string, today time.Time) (w window, ok bool) {
	w.last, w.step = today, 1
	weeks := map[string]int{"4w": 4, "13w": 13}[name]
	switch {
	case weeks > 0:
		w.first = today.AddDate(0, 0, 1-7*weeks)
		w.beforeFirst, w.beforeLast = w.first.AddDate(0, 0, -7*weeks), w.first.AddDate(0, 0, -1)
		for i := range weeks {
			w.columns = append(w.columns, w.first.AddDate(0, 0, 7*i))
		}
	case name == "12m":
		w.first, w.step = calendar.Month(today).AddDate(0, -11, 0), 7
		w.beforeFirst = w.first.AddDate(-1, 0, 0)
		w.beforeLast = calendar.MonthDay(today.Year()-1, today.Month(), today.Day())
		for i := range 12 {
			w.columns = append(w.columns, w.first.AddDate(0, i, 0))
		}
	default:
		return w, false
	}
	return w, true
}

// Analytics answers every chart of one period in one transaction, so their totals agree.
func (s *Service) Analytics(ctx context.Context, userID, period string) (view AnalyticsResponse, err error) {
	if _, ok := windowOf(period, time.Time{}); !ok {
		return view, response.Invalid(map[string]string{"period": "Choose 4w, 13w or 12m"})
	}
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		view, err = s.analytics(ctx, tx, period)
		return err
	})
	return view, err
}

func (s *Service) analytics(ctx context.Context, tx *gorm.DB, period string) (view AnalyticsResponse, err error) {
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return view, err
	}
	location, err := settings.Location()
	if err != nil {
		return view, fmt.Errorf("load time zone: %w", err)
	}
	w, _ := windowOf(period, calendar.Today(s.now(), location))
	flow, err := s.ledger.Flow(ctx, tx, w.beforeFirst, w.last, location)
	if err != nil {
		return view, err
	}
	view = AnalyticsResponse{From: w.first.Format(time.DateOnly), To: w.last.Format(time.DateOnly), Balances: []Point{}, Spans: make([]Span, len(w.columns))}
	if view.PeriodTotals, err = s.ledger.Totals(ctx, tx, w.first, w.last, location); err != nil {
		return view, err
	}
	started := ""
	if flow.Started != nil {
		started = flow.Started.In(location).Format(time.DateOnly)
	}
	for i, first := range w.columns {
		last := w.last
		if i+1 < len(w.columns) {
			last = w.columns[i+1].AddDate(0, 0, -1)
		}
		view.Spans[i] = Span{From: first.Format(time.DateOnly), To: last.Format(time.DateOnly)}
	}
	balance, column, before := flow.Opening, 0, Before{}
	for day := w.beforeFirst; !day.After(w.last); day = day.AddDate(0, 0, 1) {
		on := day.Format(time.DateOnly)
		one := flow.Days[on]
		balance += one.Change
		if day.Before(w.first) {
			if !day.After(w.beforeLast) {
				before.Income += one.Income
				before.Spent += one.Spent
			}
			continue
		}
		for on > view.Spans[column].To {
			column++
		}
		view.Spans[column].Income += one.Income
		view.Spans[column].Spent += one.Spent
		left := int(w.last.Sub(day).Hours() / 24)
		if started != "" && on >= started && left%w.step == 0 {
			view.Balances = append(view.Balances, Point{On: on, Balance: balance})
		}
	}
	if started != "" && started <= w.beforeFirst.Format(time.DateOnly) {
		view.Before = &before
	}
	return view, nil
}
