// Package statements owns account and summary statements with PDF, Excel and CSV export.
package statements

import (
	"strconv"
	"strings"
	"time"
)

// Kind tells every writer, and the screen, how to show a column.
type Kind string

const (
	Text   Kind = "text"
	Moment Kind = "moment"
	Money  Kind = "money"
)

type Column struct {
	Key   string  `json:"key"`
	Label string  `json:"label"`
	Kind  Kind    `json:"kind"`
	wide  float64 // share of the width on paper
}

// Fact is one figure above the rows.
type Fact struct {
	Label  string `json:"label"`
	Amount int64  `json:"amount"`
}

// Report is one statement. The screen and all three files are written from it, so they agree.
// A cell holds text, a moment, an amount in minor units, or nil where there is nothing.
type Report struct {
	Type     string    `json:"type"`
	Title    string    `json:"title"`
	Owner    string    `json:"owner"`
	Currency string    `json:"currency"`
	From     string    `json:"from"`
	To       string    `json:"to"`
	MadeAt   time.Time `json:"made_at"`
	Summary  []Fact    `json:"summary"`
	Columns  []Column  `json:"columns"`
	Rows     [][]any   `json:"rows"`
	Totals   []any     `json:"totals"` // one cell for each column
	RowCount int       `json:"row_count"`
}

// disclaimer stands on every file: nobody may take it for a document of a bank.
const disclaimer = "Personal record. Not a bank statement."

func date(label string) Column { return Column{Key: "date", Label: label, Kind: Moment, wide: 1.25} }

func words(key, label string, wide float64) Column {
	return Column{Key: key, Label: label, Kind: Text, wide: wide}
}

func money(key, label string) Column { return Column{Key: key, Label: label, Kind: Money, wide: 1.15} }

// amount is an amount cell, empty when there is nothing to show.
func amount(value int64) any {
	if value == 0 {
		return nil
	}
	return value
}

func inOut(moved int64) (in, out any) {
	return amount(max(0, moved)), amount(max(0, -moved))
}

// total sums every money column except balances, and names the row in its first cell.
func (r *Report) total(balance any) {
	r.Totals = make([]any, len(r.Columns))
	for i, column := range r.Columns {
		if column.Kind != Money {
			continue
		}
		if column.Key == "balance" {
			r.Totals[i] = balance
			continue
		}
		var sum int64
		for _, row := range r.Rows {
			if value, ok := row[i].(int64); ok {
				sum += value
			}
		}
		r.Totals[i] = sum
	}
	r.Totals[0] = "Total"
	r.RowCount = len(r.Rows)
}

// cents is true when some amount is not a whole shilling. Then every amount shows them.
func (r *Report) cents() bool {
	odd := func(cells []any) bool {
		for _, cell := range cells {
			if value, ok := cell.(int64); ok && value%100 != 0 {
				return true
			}
		}
		return false
	}
	for _, fact := range r.Summary {
		if fact.Amount%100 != 0 {
			return true
		}
	}
	for _, row := range r.Rows {
		if odd(row) {
			return true
		}
	}
	return odd(r.Totals)
}

// plain writes 1250000.50, for machines.
func plain(minor int64) string {
	sign := ""
	if minor < 0 {
		sign, minor = "-", -minor
	}
	return sign + strconv.FormatInt(minor/100, 10) + "." + string([]byte{byte('0' + minor/10%10), byte('0' + minor%10)})
}

// readable writes 1,250,000 or 1,250,000.50, for people.
func readable(minor int64, cents bool) string {
	text, sign := plain(minor), ""
	if strings.HasPrefix(text, "-") {
		text, sign = text[1:], "-"
	}
	whole, part := text[:len(text)-3], text[len(text)-3:]
	for at := len(whole) - 3; at > 0; at -= 3 {
		whole = whole[:at] + "," + whole[at:]
	}
	if !cents {
		part = ""
	}
	return sign + whole + part
}

// fileName is safe on every system: "CRDB 2026-12-01 to 2026-12-31".
func (r *Report) fileName() string {
	title := strings.Map(func(letter rune) rune {
		if letter < 32 || strings.ContainsRune(`\/:*?"<>|`, letter) {
			return -1
		}
		return letter
	}, r.Title)
	return strings.TrimSpace(title) + " " + r.From + " to " + r.To
}
