package wealth

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/response"
)

// allocate sets a distributed income aside, and uses what was set aside for an investment
// when that investment is paid from the same account.
func (s *Service) allocate(ctx context.Context, tx *gorm.DB, userID string, posted ledger.Posted) error {
	tx, entry := tx.WithContext(ctx), posted.Entry
	if entry.Kind == ledger.InvestmentPaid {
		all, err := held(tx)
		if err != nil {
			return err
		}
		used := min(entry.Amount, heldIn(all, entry.InvestmentID, entry.AccountID))
		if used <= 0 {
			return nil
		}
		return insertAllocation(tx, userID, allocation{
			Pot: investmentPot(entry.InvestmentID), AccountID: entry.AccountID, Amount: -used, OccurredAt: entry.OccurredAt, TransactionID: &posted.ID,
		})
	}
	if len(entry.Distribution) == 0 {
		return nil
	}
	var total int64
	for _, share := range entry.Distribution {
		target, err := openPot(tx, share)
		if err != nil {
			return err
		}
		total += share.Amount
		err = insertAllocation(tx, userID, allocation{
			Pot: target, AccountID: entry.AccountID, Amount: share.Amount, OccurredAt: entry.OccurredAt, TransactionID: &posted.ID,
		})
		if err != nil {
			return err
		}
	}
	// The income is already in the balance here, and the shares are already set aside.
	accounts, err := s.accounts(ctx, tx)
	if err != nil {
		return err
	}
	if account := accounts[entry.AccountID]; account.Free < 0 {
		return response.Invalid(map[string]string{"distribution": fmt.Sprintf("Only %s can be set aside in %s", shillings(max(0, account.Free+total)), account.Name)})
	}
	return nil
}

func openPot(tx *gorm.DB, share ledger.Share) (Pot, error) {
	if share.GoalID != "" {
		found, err := findGoal(tx, share.GoalID)
		if err == nil && found.ArchivedAt != nil {
			err = response.Invalid(map[string]string{"distribution": found.Name + " is archived"})
		}
		return goalPot(share.GoalID), err
	}
	found, err := findInvestment(tx, share.InvestmentID)
	if err == nil && found.ArchivedAt != nil {
		err = response.Invalid(map[string]string{"distribution": found.Title + " is archived"})
	}
	return investmentPot(share.InvestmentID), err
}

// takeBack adds the opposite of everything that a cancelled entry set aside or used.
func (s *Service) takeBack(ctx context.Context, tx *gorm.DB, _, transactionID, reversalID string) error {
	err := tx.WithContext(ctx).Exec(`INSERT INTO allocations (user_id, account_id, goal_id, investment_id, amount, occurred_at, transaction_id, note)
		SELECT user_id, account_id, goal_id, investment_id, -amount, occurred_at, ?::uuid, note FROM allocations WHERE transaction_id = ? ORDER BY id`,
		reversalID, transactionID).Error
	if err != nil {
		return fmt.Errorf("take back set aside: %w", err)
	}
	return nil
}

// keepDistribution gives a corrected income the same shares as before, unless the correction
// says otherwise. When the income became smaller, the later shares get what is left.
func (s *Service) keepDistribution(ctx context.Context, tx *gorm.DB, userID, originalID string, corrected ledger.Entry) (ledger.CorrectedFunc, error) {
	if corrected.Kind != ledger.Income || corrected.Distribution != nil {
		return nil, nil
	}
	tx = tx.WithContext(ctx)
	shares, err := rows[allocation](tx, "SELECT "+allocationColumns+" FROM allocations WHERE transaction_id = ? AND amount > 0 ORDER BY id", originalID)
	if err != nil || len(shares) == 0 {
		return nil, err
	}
	return func(newID string) error {
		left := corrected.Amount
		for _, share := range shares {
			share.Amount = min(share.Amount, left)
			left -= share.Amount
			if share.Amount == 0 {
				break
			}
			share.AccountID, share.OccurredAt, share.TransactionID = corrected.AccountID, corrected.OccurredAt, &newID
			if err := insertAllocation(tx, userID, share); err != nil {
				return err
			}
		}
		return nil
	}, nil
}

// refuseUsed stops a cancellation that would take back money which is already used: akiba
// below zero would show free money that is not there.
func (s *Service) refuseUsed(ctx context.Context, tx *gorm.DB) error {
	tx = tx.WithContext(ctx)
	all, err := held(tx)
	if err != nil {
		return err
	}
	for _, row := range all {
		if row.Amount < 0 {
			return response.Conflict("The money this entry set aside was already used or released. Cancel or put back that first.")
		}
	}
	debts, err := rows[debt](tx, "SELECT "+debtColumns+" FROM debts")
	if err != nil {
		return err
	}
	sums, err := s.ledger.DebtSums(ctx, tx)
	if err != nil {
		return err
	}
	for _, one := range debts {
		if amount, repaid := one.amounts(sums[one.ID]); repaid > amount {
			return response.Conflict("The debt with " + one.Person + " has repayments. Cancel those first.")
		}
	}
	return nil
}

// amounts reads the lines of a debt: lending goes in, borrowing comes out.
func (d debt) amounts(sum ledger.Sum) (amount, repaid int64) {
	if d.Direction == lent {
		return sum.In, sum.Out
	}
	return sum.Out, sum.In
}
