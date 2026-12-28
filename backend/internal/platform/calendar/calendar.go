// Package calendar holds the rules for days that several modules share. Days are UTC midnights.
package calendar

import "time"

// Today is the calendar day of a moment where the person lives.
func Today(now time.Time, location *time.Location) time.Time {
	now = now.In(location)
	return time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
}

// Month is the first day of the month of a day.
func Month(day time.Time) time.Time {
	return time.Date(day.Year(), day.Month(), 1, 0, 0, 0, 0, time.UTC)
}

// MonthDay is the due day inside a month. Day 31 becomes the last day of a short month.
func MonthDay(year int, month time.Month, day int) time.Time {
	last := time.Date(year, month+1, 0, 0, 0, 0, 0, time.UTC).Day()
	return time.Date(year, month, min(day, last), 0, 0, 0, 0, time.UTC)
}

// Occurrences lists a monthly item's due dates after `after`, up to and including `until`.
func Occurrences(dueDay int, startsOn, after, until time.Time) []time.Time {
	var dates []time.Time
	for month := time.Date(after.Year(), after.Month(), 1, 0, 0, 0, 0, time.UTC); !month.After(until); month = month.AddDate(0, 1, 0) {
		on := MonthDay(month.Year(), month.Month(), dueDay)
		if on.After(after) && !on.After(until) && !on.Before(startsOn) {
			dates = append(dates, on)
		}
	}
	return dates
}
