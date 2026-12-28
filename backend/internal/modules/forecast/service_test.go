package forecast

import (
	"testing"
	"time"

	"financial-system/backend/internal/modules/ledger"
)

func TestPayFrom(t *testing.T) {
	gone := time.Now()
	accounts := []ledger.AccountResponse{
		{ID: "cash", Name: "Cash", Free: 50}, {ID: "crdb", Name: "CRDB", Free: 900}, {ID: "old", Name: "Old", Free: 5_000, ArchivedAt: &gone},
		{ID: "mpesa", Name: "M-Pesa", Free: 300}, {ID: "nmb", Name: "NMB", Free: -10},
	}
	paying, transfers := payFrom(accounts, 900)
	if len(paying) != 4 || paying[0].ID != "crdb" || !paying[0].Enough || paying[1].ID != "mpesa" || paying[1].Enough || len(transfers) != 0 {
		t.Errorf("one can pay: %+v, %+v", paying, transfers)
	}
	if _, transfers = payFrom(accounts, 1_220); len(transfers) != 2 || transfers[0].From != "M-Pesa" || transfers[0].Amount != 300 || transfers[1].Amount != 20 || transfers[1].To != "CRDB" {
		t.Errorf("two transfers: %+v", transfers)
	}
	if _, transfers = payFrom(accounts, 1_251); len(transfers) != 0 {
		t.Errorf("not enough anywhere: %+v", transfers)
	}
	if paying, _ = payFrom(nil, 1); len(paying) != 0 {
		t.Errorf("no accounts: %+v", paying)
	}
}
