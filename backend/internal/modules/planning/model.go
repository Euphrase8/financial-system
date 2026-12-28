// Package planning owns salary, other income, monthly purchases and daily use.
package planning

import (
	"time"

	"financial-system/backend/internal/platform/calendar"
)

const (
	kindBill = "bill"
	monthly  = "monthly"
	once     = "once"

	statusDone     = "done"
	statusSkipped  = "skipped"
	statusLate     = "late"
	statusDueToday = "due_today"
	statusUpcoming = "upcoming"
)

// monthFormat is how a month travels: 2026-12.
const monthFormat = "2006-01"

// item is planned money. Days are UTC midnights.
type item struct {
	ID         string
	Kind       string
	Title      string
	Amount     int64
	Schedule   string
	DueDay     *int
	DueOn      *time.Time
	StartsOn   time.Time // a monthly item counts from here
	EndsOn     *time.Time
	Confirmed  bool
	AccountID  *string
	CategoryID *string
	ArchivedAt *time.Time
}

// settlement finishes one month of an item, and keeps what was planned then.
type settlement struct {
	PlanItemID    string
	Period        time.Time
	Status        string
	TransactionID *string
	Amount        int64
	DueOn         time.Time
}

// dueIn is the day the item is due inside a month, when it is due there at all.
func (i item) dueIn(month time.Time) (time.Time, bool) {
	if i.Schedule == once {
		return *i.DueOn, calendar.Month(*i.DueOn).Equal(month)
	}
	due := calendar.MonthDay(month.Year(), month.Month(), *i.DueDay)
	return due, !due.Before(i.StartsOn) && (i.EndsOn == nil || !due.After(*i.EndsOn))
}

// dueDays lists the days after `after`, up to and including `until`, on which the item is due.
func (i item) dueDays(after, until time.Time) []time.Time {
	if i.Schedule == once {
		if i.DueOn.After(after) && !i.DueOn.After(until) {
			return []time.Time{*i.DueOn}
		}
		return nil
	}
	if i.EndsOn != nil && i.EndsOn.Before(until) {
		until = *i.EndsOn
	}
	return calendar.Occurrences(*i.DueDay, i.StartsOn, after, until)
}

func statusOn(due, today time.Time) string {
	switch {
	case due.Before(today):
		return statusLate
	case due.Equal(today):
		return statusDueToday
	default:
		return statusUpcoming
	}
}
