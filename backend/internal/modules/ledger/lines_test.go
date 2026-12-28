package ledger

import (
	"strings"
	"testing"
)

func TestLinesOfEveryKind(t *testing.T) {
	const amount, fee = 100_000_00, 500_00
	entry := Entry{Amount: amount, AccountID: "account", ToAccountID: "other", CategoryID: "category", InvestmentID: "land", DebtID: "juma"}
	system := systemCategories{fees: "fees", unexplainedIn: "found", unexplainedOut: "missing"}
	type want map[string]int64
	tests := map[Kind]struct {
		plain   want
		withFee want // nil when this kind cannot have a fee
	}{
		Opening:          {want{"account": amount, "equity": -amount}, nil},
		Income:           {want{"account": amount, "category": -amount}, nil},
		Expense:          {want{"account": -amount, "category": amount}, want{"account": -amount - fee, "category": amount, "fees": fee}},
		Transfer:         {want{"account": -amount, "other": amount}, want{"account": -amount - fee, "other": amount, "fees": fee}},
		FoundMoney:       {want{"account": amount, "found": -amount}, nil},
		MissingMoney:     {want{"account": -amount, "missing": amount}, nil},
		InvestmentPaid:   {want{"account": -amount, "land": amount}, want{"account": -amount - fee, "land": amount, "fees": fee}},
		InvestmentBefore: {want{"land": amount, "equity": -amount}, nil},
		InvestmentReturn: {want{"account": amount, "land": -amount}, nil},
		Lend:             {want{"account": -amount, "juma": amount}, want{"account": -amount - fee, "juma": amount, "fees": fee}},
		Borrow:           {want{"account": amount, "juma": -amount}, nil},
		RepaidToMe:       {want{"account": amount, "juma": -amount}, nil},
		RepaidByMe:       {want{"account": -amount, "juma": amount}, want{"account": -amount - fee, "juma": amount, "fees": fee}},
		LentBefore:       {want{"juma": amount, "equity": -amount}, nil},
		BorrowedBefore:   {want{"juma": -amount, "equity": amount}, nil},
	}
	if len(tests) != len(storedType) {
		t.Fatalf("%d kinds tested, %d exist", len(tests), len(storedType))
	}
	check := func(t *testing.T, entry Entry, want want) {
		t.Helper()
		lines, err := buildLines(entry, system)
		if err != nil {
			t.Fatal(err)
		}
		got, sum := map[string]int64{}, int64(0)
		for _, line := range lines {
			got[target(line)] += line.Amount
			sum += line.Amount
		}
		if sum != 0 || len(got) != len(want) || len(lines) != len(want) {
			t.Fatalf("got %v with sum %d, want %v", got, sum, want)
		}
		for name, amount := range want {
			if got[name] != amount {
				t.Errorf("%s = %d, want %d", name, got[name], amount)
			}
		}
	}
	for kind, tt := range tests {
		t.Run(string(kind), func(t *testing.T) {
			entry := entry
			entry.Kind = kind
			check(t, entry, tt.plain)
			entry.Fee = fee
			if tt.withFee != nil {
				check(t, entry, tt.withFee)
			} else if _, err := buildLines(entry, system); err == nil || !strings.Contains(err.Error(), "fee") {
				t.Fatalf("a fee must be refused, got %v", err)
			}
		})
	}
	if _, err := buildLines(Entry{Kind: "gift", Amount: 1}, system); err == nil {
		t.Fatal("an unknown kind must be refused")
	}
}

func target(line Line) string {
	for _, id := range []*string{line.AccountID, line.CategoryID, line.InvestmentID, line.DebtID} {
		if id != nil {
			return *id
		}
	}
	return "equity"
}
