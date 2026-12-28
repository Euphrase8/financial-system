package capture

import (
	"testing"

	"financial-system/backend/internal/modules/ledger"
)

func TestTheTwoSelcomAccounts(t *testing.T) {
	wallet, bank := ledger.AccountResponse{ID: "wallet", Kind: "mobile", Provider: "selcom"}, ledger.AccountResponse{ID: "bank", Kind: "bank", Provider: "selcom_bank"}
	for _, c := range []struct {
		text string
		have []ledger.AccountResponse
		want string
	}{
		{"Selcom Microfinance Bank: TZS 500 debited", []ledger.AccountResponse{wallet, bank}, "bank"},
		{"Selcom: TZS 500 debited", []ledger.AccountResponse{wallet, bank}, "wallet"},
		{"Selcom: TZS 500 debited", []ledger.AccountResponse{bank}, "bank"},
		{"SELCOM MICROFINANCE BANK: TZS 500 debited", []ledger.AccountResponse{wallet}, "wallet"},
	} {
		if source, _ := findSides(c.text, read(c.text, zone, clock), c.have); source.id != c.want {
			t.Errorf("%s with %d accounts: %+v", c.text, len(c.have), source)
		}
	}
	if got := readProvider("Selcom Microfinance Bank: TZS 500 debited"); got != "selcom_bank" {
		t.Errorf("provider: %q", got)
	}
}

// Invented wording, like the reader's tests: it proves the rules, not the layout of a provider.
func TestFindsBothAccounts(t *testing.T) {
	one := func(id, kind, provider, end string, balance int64) ledger.AccountResponse {
		return ledger.AccountResponse{ID: id, Name: id, Kind: kind, Provider: provider, NumberEnd: end, Balance: balance * 100}
	}
	accounts := []ledger.AccountResponse{
		one("mpesa", "mobile", "mpesa", "5678", 90_000), one("crdb", "bank", "crdb", "1234", 500_000), one("nmb", "bank", "nmb", "", 7_000),
		one("dtb1", "bank", "dtb", "4401", 1_000), one("dtb2", "bank", "dtb", "4402", 2_000), one("Halopesa", "mobile", "other", "", 0), one("cash", "cash", "cash", "", 0),
	}
	for _, c := range []struct {
		text, source, target string
		sure                 bool // of the other side
	}{
		{"CRDB: you have transferred TZS 100,000 to M-Pesa on 27/12/2026", "crdb", "mpesa", false},
		{"CRDB: you have transferred TZS 100,000 to your M-Pesa account", "crdb", "mpesa", true},
		{"M-Pesa: you have received TZS 100,000 from CRDB on 27/12/2026", "crdb", "mpesa", false},
		{"TZS 50,000 transferred from A/C ***1234 to 255712345678. Ref FT1234567", "crdb", "mpesa", true},
		{"Dear customer, your A/C 0150xxxx1234 has been debited TZS 9,000 at SHOPPERS", "crdb", "", false},
		{"Akaunti yako inayoishia 1234 imewekwa TZS 9,000", "", "crdb", false},
		{"Umetuma Tsh 20,000 kwenda akaunti yako ya CRDB kutoka M-Pesa", "mpesa", "crdb", true},
		{"Your DTB account ending 4402 was debited TZS 500", "dtb2", "", false},
		{"DTB: TZS 500 debited", "", "", false}, // two accounts there
		{"M-Pesa: umetoa Tsh 30,000 kwa wakala NEEMA", "mpesa", "cash", true},
		{"NMB: withdrawn TZS 5,000 at ATM", "nmb", "cash", true},
		{"Halopesa: you paid TZS 500 to Duka", "Halopesa", "", false},
		{"Umelipa Tsh 10,000 kwa DUKA. Salio Tsh 80,000", "mpesa", "", false}, // by the balance
		{"Umelipa Tsh 10,000 kwa DUKA. Salio Tsh 81,000", "", "", false},
		{"M-Pesa: paid TZS 1,234 to JUMA on 05/06/1234. Ref 99881234", "mpesa", "", false},
		{"CRDB: TZS 700 sent to CRDB", "crdb", "", false},
	} {
		source, target := findSides(c.text, read(c.text, zone, clock), accounts)
		other := target
		if read(c.text, zone, clock).Direction == "in" {
			other = source
		}
		if source.id != c.source || target.id != c.target || (other.id != "" && other.sure != c.sure) {
			t.Errorf("%s\n got %+v to %+v", c.text, source, target)
		}
	}
}
