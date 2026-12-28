// Package wealth owns akiba goals, investments, debts, money set aside and the distribution rule.
package wealth

import (
	"strconv"
	"time"
)

type goal struct {
	ID         string
	Name       string
	Target     *int64
	TargetOn   *time.Time
	ArchivedAt *time.Time
}

type investment struct {
	ID         string
	Title      string
	Kind       string
	Target     *int64
	Note       string
	ArchivedAt *time.Time
}

type valuation struct {
	InvestmentID string
	ValuedOn     time.Time
	Value        int64
}

const (
	lent     = "lent"
	borrowed = "borrowed"
)

type debt struct {
	ID         string
	Person     string
	Direction  string
	DueOn      *time.Time
	Note       string
	ArchivedAt *time.Time
}

// Pot is a goal or an investment that money is set aside for. One of the two is given.
type Pot struct {
	GoalID       *string
	InvestmentID *string
}

func goalPot(id string) Pot       { return Pot{GoalID: &id} }
func investmentPot(id string) Pot { return Pot{InvestmentID: &id} }

// key is unique, because all IDs are.
func (p Pot) key() string {
	if p.GoalID != nil {
		return *p.GoalID
	}
	return *p.InvestmentID
}

// allocation sets money aside, or releases it when the amount is below zero.
type allocation struct {
	Pot
	AccountID     string
	Amount        int64
	OccurredAt    time.Time
	TransactionID *string
	Note          string
	ClientID      *string
}

const (
	fixed   = "fixed"
	percent = "percent" // in hundredths: 1050 is 10.5 percent
)

type Step struct {
	Pot
	AppliesTo string
	Mode      string
	Value     int64
}

// distribute runs the steps in order. A small income gives later steps what is left, or nothing.
func distribute(amount int64, steps []Step) []int64 {
	shares, left := make([]int64, len(steps)), amount
	for i, one := range steps {
		share := one.Value
		if one.Mode == percent {
			// Split first, because amount × 10000 can be too large for an int64.
			share = amount/10_000*one.Value + amount%10_000*one.Value/10_000
			share -= share % 100 // whole shillings
		}
		shares[i] = min(share, left)
		left -= shares[i]
	}
	return shares
}

// shillings writes 150000000 as 1,500,000 and leaves out cents of zero.
func shillings(minor int64) string {
	sign := ""
	if minor < 0 {
		sign, minor = "-", -minor
	}
	digits := strconv.FormatInt(minor/100, 10)
	for i := len(digits) - 3; i > 0; i -= 3 {
		digits = digits[:i] + "," + digits[i:]
	}
	if cents := minor % 100; cents > 0 {
		digits += "." + strconv.FormatInt(100+cents, 10)[1:]
	}
	return sign + digits
}
