package capture

import (
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/xuri/excelize/v2"
)

// Columns say where each fact stands, counted from zero. Minus one is not in the file.
type Columns struct {
	Header    int `json:"header"` // the row with the headings
	Date      int `json:"date"`
	Details   int `json:"details"`
	Reference int `json:"reference"`
	Debit     int `json:"debit"`
	Credit    int `json:"credit"`
	Amount    int `json:"amount"` // one signed column in place of debit and credit
	Balance   int `json:"balance"`
}

func noColumns() Columns { return Columns{-1, -1, -1, -1, -1, -1, -1, -1} }

// clear is true when every movement can be read.
func (c Columns) clear() bool {
	return c.Header >= 0 && c.Date >= 0 && (c.Amount >= 0 || (c.Debit >= 0 && c.Credit >= 0))
}

func (c *Columns) fields() map[string]*int {
	return map[string]*int{"date": &c.Date, "details": &c.Details, "reference": &c.Reference, "debit": &c.Debit, "credit": &c.Credit, "amount": &c.Amount, "balance": &c.Balance}
}

// headings are the names that a column may have, without spaces and signs. Earlier names win.
var headings = map[string][]string{
	"date":      {"transactiondate", "transdate", "txndate", "trandate", "tarehe", "date", "datetime", "dateandtime", "completiontime", "postingdate", "bookingdate", "valuedate"},
	"details":   {"details", "description", "narration", "transactiondetails", "particulars", "narrative", "maelezo", "remarks", "purpose", "transactiondescription"},
	"reference": {"reference", "referenceno", "referencenumber", "refno", "ref", "transactionid", "transactionreference", "receiptno", "receipt", "kumbukumbu", "chequeno"},
	"debit":     {"debit", "debits", "dr", "withdrawal", "withdrawals", "withdrawn", "moneyout", "paidout", "out", "debitamount"},
	"credit":    {"credit", "credits", "cr", "deposit", "deposits", "moneyin", "paidin", "in", "creditamount"},
	"amount":    {"amount", "transactionamount", "kiasi"},
	"balance":   {"balance", "runningbalance", "closingbalance", "bookbalance", "accountbalance", "salio"},
}

var inBrackets = regexp.MustCompile(`\([^)]*\)`)

func plainHeading(text string) string {
	text = inBrackets.ReplaceAllString(strings.ToLower(text), "")
	return strings.TrimSuffix(strings.Map(func(letter rune) rune {
		if unicode.IsLetter(letter) || unicode.IsDigit(letter) {
			return letter
		}
		return -1
	}, text), "tzs")
}

// findColumns looks for the row with the most known headings.
func findColumns(table [][]string) Columns {
	best, most := noColumns(), 0
	for at, row := range table[:min(len(table), headerWithin)] {
		found, count := noColumns(), 0
		found.Header = at
		for name, field := range found.fields() {
			rank := len(headings[name])
			for column, cell := range row {
				if place := slices.Index(headings[name], plainHeading(cell)); place >= 0 && place < rank {
					*field, rank = column, place
				}
			}
			if *field >= 0 {
				count++
			}
		}
		if count > most && count >= 2 {
			best, most = found, count
		}
	}
	if best.Debit >= 0 && best.Credit >= 0 {
		best.Amount = -1
	}
	return best
}

// valid keeps columns that a person chose inside the file.
func (c Columns) valid(table [][]string) bool {
	if c.Header < 0 || c.Header >= min(len(table), headerWithin) {
		return false
	}
	for _, field := range c.fields() {
		if *field < -1 || *field >= maxColumns {
			return false
		}
	}
	return true
}

func cell(row []string, at int) string {
	if at < 0 || at >= len(row) {
		return ""
	}
	return strings.TrimSpace(row[at])
}

var (
	amountText = regexp.MustCompile(`(?i)^\(?([+-]?)\s*(?:tzs|tshs?|shs?)?\.?\s*([+-]?)\s*([0-9][0-9, ]*(?:\.[0-9]+)?)\s*(?:tzs|/=)?\)?\s*(dr|cr)?\.?$`)
	noAmount   = regexp.MustCompile(`^[-–—0.,\s]*$`)
	shortDate  = regexp.MustCompile(`(?i)\b([0-9]{1,2})[ \-/]([a-z]{3})[a-z]*[ \-/,]+(20[0-9]{2}|[0-9]{2})\b`)
)

// cellAmount reads one cell. Empty, "-" and "0.00" are no amount. Ok is false for a text
// that is not an amount.
func cellAmount(text string) (minor int64, ok bool) {
	if noAmount.MatchString(text) {
		return 0, true
	}
	match := amountText.FindStringSubmatch(text)
	if match == nil {
		return 0, false
	}
	digits := strings.ReplaceAll(match[3], " ", "")
	if _, part, found := strings.Cut(digits, "."); found && len(part) > 2 {
		// Excel keeps 0.1 + 0.2 as 0.30000000000000004.
		value, err := strconv.ParseFloat(strings.ReplaceAll(digits, ",", ""), 64)
		if err != nil {
			return 0, false
		}
		digits = strconv.FormatFloat(value, 'f', 2, 64)
	}
	minor, ok = parseMoney(digits)
	if match[1] == "-" || match[2] == "-" || strings.HasPrefix(text, "(") || strings.EqualFold(match[4], "dr") {
		minor = -minor
	}
	return minor, ok
}

// monthFirst is true when the numbers can only be month and then day.
func monthFirst(table [][]string, c Columns) bool {
	seen := false
	for _, row := range table[c.Header+1:] {
		match := numericDate.FindStringSubmatch(cell(row, c.Date))
		if match == nil {
			continue
		}
		first, _ := strconv.Atoi(match[1])
		second, _ := strconv.Atoi(match[2])
		if first > 12 {
			return false
		}
		seen = seen || second > 12
	}
	return seen
}

// cellMoment reads a date cell: text, or the day number that Excel keeps.
func cellMoment(text string, american bool, location *time.Location) (moment time.Time, timed, ok bool) {
	if serial, err := strconv.ParseFloat(text, 64); err == nil {
		if serial < 30_000 || serial > 80_000 {
			return moment, false, false
		}
		at, err := excelize.ExcelDateToTime(serial, false)
		if err != nil {
			return moment, false, false
		}
		at = at.Round(time.Second)
		timed = at.Hour()+at.Minute()+at.Second() > 0
		hour, minute, second := 12, 0, 0
		if timed {
			hour, minute, second = at.Clock()
		}
		return time.Date(at.Year(), at.Month(), at.Day(), hour, minute, second, 0, location), timed, true
	}
	if match := numericDate.FindStringSubmatchIndex(text); match != nil && american {
		text = text[:match[2]] + text[match[4]:match[5]] + "/" + text[match[2]:match[3]] + text[match[5]:]
	}
	if match := shortDate.FindStringSubmatchIndex(text); match != nil && match[7]-match[6] == 2 {
		text = text[:match[6]] + "20" + text[match[6]:]
	}
	far := time.Date(2101, 1, 1, 0, 0, 0, 0, time.UTC)
	at, timed := readMoment(text, location, far)
	if at == nil {
		return moment, false, false
	}
	return *at, timed, true
}
