package capture

import (
	"context"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
)

// What a message or a statement row is, compared with what is recorded.
const (
	isNew      = "new"      // nothing like it exists
	isRecorded = "recorded" // the same reference is on an entry of this account
	isSame     = "same"     // the same account, direction and amount within a day: ask
	isTransfer = "transfer" // the other half of an entry between own accounts: ask
	isUnclear  = "unclear"  // the text does not say how much, or which way
)

const (
	sameWithin  = 1 // days
	otherWithin = 2
)

// candidate is one movement that an outside source tells about.
type candidate struct {
	accountID string // empty when it is not known
	in        bool
	amount    int64
	on        time.Time // zero when it is not known
	reference string
}

// known holds the entries near the candidates.
type known struct {
	byAccount  map[string][]ledger.Movement
	references map[string][]ledger.ReferenceUse
	used       map[string]bool // each side of an entry explains one candidate only
}

// loadKnown reads the entries of every account between two moments, with room on both sides.
func (s *Service) loadKnown(ctx context.Context, tx *gorm.DB, accounts []ledger.AccountResponse, references []string, first, last time.Time, location *time.Location) (*known, error) {
	k := &known{byAccount: map[string][]ledger.Movement{}, used: map[string]bool{}}
	var err error
	if k.references, err = s.ledger.References(ctx, tx, references); err != nil || first.IsZero() {
		return k, err
	}
	first, last = first.In(location).AddDate(0, 0, -otherWithin), last.In(location).AddDate(0, 0, otherWithin)
	for _, account := range accounts {
		_, list, err := s.ledger.Movements(ctx, tx, ledger.AccountSide, account.ID, first, last, location)
		if err != nil {
			return nil, err
		}
		k.byAccount[account.ID] = list
	}
	return k, nil
}

// daysBetween counts calendar days, because many sources give no time.
func daysBetween(a, b time.Time, location *time.Location) int {
	day := func(at time.Time) time.Time {
		at = at.In(location)
		return time.Date(at.Year(), at.Month(), at.Day(), 0, 0, 0, 0, time.UTC)
	}
	days := int(day(a).Sub(day(b)).Hours() / 24)
	return max(days, -days)
}

func (k *known) find(c candidate, location *time.Location) (kind, transactionID string) {
	for _, use := range k.references[c.reference] {
		if c.reference != "" && (c.accountID == "" || c.accountID == use.AccountID) {
			return isRecorded, use.TransactionID
		}
	}
	if c.accountID == "" || c.on.IsZero() {
		return isNew, ""
	}
	if id := k.nearest(c, c.accountID, c.in, sameWithin, location, func(one ledger.Movement) bool {
		reference := one.Reference
		if one.ToAccount != nil && one.ToAccount.ID == c.accountID {
			reference = one.ToReference
		}
		return one.Type != "opening" && (reference == "" || c.reference == "" || strings.EqualFold(reference, c.reference))
	}); id != "" {
		return isSame, id
	}
	for account := range k.byAccount {
		if account == c.accountID {
			continue
		}
		if id := k.nearest(c, account, !c.in, otherWithin, location, func(one ledger.Movement) bool {
			return one.Type == "income" || one.Type == "expense"
		}); id != "" {
			return isTransfer, id
		}
	}
	return isNew, ""
}

func (k *known) nearest(c candidate, account string, in bool, within int, location *time.Location, fits func(ledger.Movement) bool) string {
	best, far := "", time.Duration(-1)
	for _, one := range k.byAccount[account] {
		if (one.Moved > 0) != in || (one.Amount != c.amount && one.Amount+one.Fee != c.amount) || k.used[account+one.ID] || !fits(one) {
			continue
		}
		if daysBetween(one.OccurredAt, c.on, location) > within {
			continue
		}
		if distance := one.OccurredAt.Sub(c.on).Abs(); far < 0 || distance < far {
			best, far = one.ID, distance
		}
	}
	if best != "" {
		k.used[account+best] = true
	}
	return best
}
