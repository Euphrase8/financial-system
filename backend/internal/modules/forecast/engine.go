// Package forecast predicts how much money is free on any date and answers "Can I buy this?".
// This file is pure: the same input always gives the same answer, with no clock and no database.
package forecast

import (
	"errors"
	"sort"
	"time"
)

// CheckDays is how far past a purchase the lowest balance is searched.
const CheckDays = 90

// SearchDays is how far ahead the first safe day is searched.
const SearchDays = 365

// MaxAmount keeps every sum far away from the int64 limit.
const MaxAmount = 1_000_000_000_000_000

type Verdict string

const (
	Safe   Verdict = "safe"    // stays at or above the emergency minimum
	Tight  Verdict = "tight"   // uses emergency money, nothing else
	NotYet Verdict = "not_yet" // bills, akiba or investment would suffer
)

// Event is dated money. Plus comes in, minus goes out.
type Event struct {
	On     time.Time
	Title  string
	Amount int64
}

// Input holds minor units and UTC midnights. Free is today's money outside akiba and investment.
type Input struct {
	Today     time.Time
	Free      int64
	DailyUse  int64
	Emergency int64
	Events    []Event // only those after today; use Occurrences to build them
}

type Purchase struct {
	Amount   int64
	Fee      int64
	BuyOn    time.Time
	TargetOn time.Time
}

type Point struct {
	On   time.Time
	Free int64
}

type Result struct {
	Verdict       Verdict
	TargetWithout int64
	TargetWith    int64
	Lowest        Point
	MaxOnBuyDay   int64      // most that can be spent on the buy day and stay Safe
	FirstSafeOn   *time.Time // nil when no day within SearchDays is safe
	Without       []Point
	With          []Point
}

var ErrInput = errors.New("forecast: invalid input")

func daysBetween(from, to time.Time) int { return int(to.Sub(from).Hours() / 24) }

// Series returns the free balance at the end of each day, from today for the given number of days.
// Daily use starts tomorrow, because what was spent today is already in Free.
func Series(in Input, days int) []Point {
	moves := make([]int64, days+1)
	for _, event := range in.Events {
		if at := daysBetween(in.Today, event.On); at >= 0 && at <= days {
			moves[at] += event.Amount
		}
	}
	points := make([]Point, days+1)
	balance := in.Free
	for day := range points {
		if day > 0 {
			balance -= in.DailyUse
		}
		balance += moves[day]
		points[day] = Point{On: in.Today.AddDate(0, 0, day), Free: balance}
	}
	return points
}

// Horizon is how many days of events Check needs for this purchase.
func Horizon(in Input, p Purchase) int {
	return max(SearchDays+CheckDays, daysBetween(in.Today, p.BuyOn)+CheckDays, daysBetween(in.Today, p.TargetOn))
}

// Check compares the plan with and without the purchase.
func Check(in Input, p Purchase) (Result, error) {
	buy, target := daysBetween(in.Today, p.BuyOn), daysBetween(in.Today, p.TargetOn)
	if p.Amount <= 0 || p.Amount > MaxAmount || p.Fee < 0 || p.Fee > MaxAmount || buy < 0 || target < buy || target > SearchDays {
		return Result{}, ErrInput
	}
	cost := p.Amount + p.Fee
	points := Series(in, Horizon(in, p))

	lowest := lowestFrom(points, buy, max(target, buy+CheckDays))
	result := Result{
		TargetWithout: points[target].Free,
		TargetWith:    points[target].Free - cost,
		Lowest:        Point{On: lowest.On, Free: lowest.Free - cost},
		MaxOnBuyDay:   max(0, lowest.Free-in.Emergency-p.Fee),
	}
	switch {
	case result.Lowest.Free >= in.Emergency:
		result.Verdict = Safe
	case result.Lowest.Free >= 0:
		result.Verdict = Tight
	default:
		result.Verdict = NotYet
	}
	for day := buy; day <= SearchDays; day++ {
		if lowestFrom(points, day, day+CheckDays).Free-cost >= in.Emergency {
			on := points[day].On
			result.FirstSafeOn = &on
			break
		}
	}

	shown := max(target, buy+CheckDays)
	result.Without = points[:shown+1]
	result.With = make([]Point, shown+1)
	copy(result.With, result.Without)
	for day := buy; day <= shown; day++ {
		result.With[day].Free -= cost
	}
	return result, nil
}

func lowestFrom(points []Point, from, to int) Point {
	low := points[from]
	for _, point := range points[from : min(to, len(points)-1)+1] {
		if point.Free < low.Free {
			low = point
		}
	}
	return low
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

// SortEvents orders events by day, with outgoing money first on the same day.
func SortEvents(events []Event) {
	sort.SliceStable(events, func(i, j int) bool {
		if !events[i].On.Equal(events[j].On) {
			return events[i].On.Before(events[j].On)
		}
		return events[i].Amount < events[j].Amount
	})
}
