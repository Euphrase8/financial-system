package capture

import (
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

var (
	zone  = time.FixedZone("EAT", 3*3600)
	clock = time.Date(2026, 12, 28, 12, 0, 0, 0, zone)
)

// These sentences are invented to test the labels. They are not real messages, and do not
// prove that any provider writes this way. Real samples replace them when the owner has some.
func TestReadsLabels(t *testing.T) {
	for _, one := range []struct {
		text, direction, provider, reference, party, at string
		amount, fee, levy, balance                      int64
	}{
		{"M-Pesa: QX12AB34CD confirmed. You have sent TZS 25,000.00 to JUMA ALLY on 27/12/2026 at 14:05. Fee TZS 300. Levy TZS 50. New balance TZS 110,450.75.",
			"out", "mpesa", "QX12AB34CD", "JUMA ALLY", "2026-12-27 14:05", 2_500_000, 30_000, 5_000, 11_045_075},
		{"Umepokea Tsh 40,000 kutoka kwa NEEMA JOHN tarehe 26-12-2026 saa 9:15 PM. Salio lako ni Tsh 90,000. Kumbukumbu namba: MP998877",
			"in", "", "MP998877", "NEEMA JOHN", "2026-12-26 21:15", 4_000_000, 0, 0, 9_000_000},
		{"CRDB: your account has been debited 120,500/= on 2026-12-25 10:30:15 for payment at SHOPPERS PLAZA. Makato: 500/= Salio: 1,000,000/= Ref: FT26359XY",
			"out", "crdb", "FT26359XY", "SHOPPERS PLAZA", "2026-12-25 10:30", 12_050_000, 50_000, 0, 100_000_000},
		{"NMB: TZS 2000000 credited 25 Dec 2026", "in", "nmb", "", "", "", 200_000_000, 0, 0, -1},
		{"Umelipa TZS 5,000 kwa LUKU 31/02/2026", "out", "", "", "LUKU", "", 500_000, 0, 0, -1},
		{"You paid TZS 100 to Duka 01/01/2027 10:00", "out", "", "", "Duka", "", 10_000, 0, 0, -1},
		{"Selcom: received TZS 10 from CRDB", "in", "selcom", "", "CRDB", "", 1_000, 0, 0, -1},
		{"Habari za asubuhi", "", "", "", "", "", 0, 0, 0, -1},
	} {
		got := read(one.text, zone, clock)
		at := ""
		if got.OccurredAt != nil && got.HasTime {
			at = got.OccurredAt.Format(momentText)
		}
		balance := int64(-1)
		if got.Balance != nil {
			balance = *got.Balance
		}
		if got.Direction != one.direction || got.Provider != one.provider || got.Reference != one.reference || got.Party != one.party || at != one.at ||
			got.Amount != one.amount || got.Fee != one.fee || got.Levy != one.levy || balance != one.balance {
			t.Errorf("%s\n got %+v at %s balance %d", one.text, got, at, balance)
		}
	}
}

const momentText = "2006-01-02 15:04"

func TestSecretsAreRefused(t *testing.T) {
	for _, text := range []string{
		"Your OTP is 482913. Do not share it.", "482913 is your verification code", "PIN: 1234", "Namba ya siri yako ni 5567", "Msimbo wako ni 99 12 34 4411",
		"Your one-time password for TZS 50,000 is 771203", "Use code 1. Your login code: 123456", "Neno la siri limebadilishwa", "TZS 50,000 sent to Juma. Code is 4821",
	} {
		if !secret(text) {
			t.Errorf("kept: %s", text)
		}
	}
	for _, text := range []string{
		"You have sent TZS 25,000 to JUMA on 27/12/2026. Never share your PIN.", "Umepokea Tsh 40,000 kutoka kwa NEEMA. Usitoe namba ya siri.", "Paid TZS 4,000 at agent 12345",
	} {
		if secret(text) {
			t.Errorf("refused: %s", text)
		}
	}
}

func TestSplit(t *testing.T) {
	for text, want := range map[string]int{
		"You sent TZS 10 to A\nYou sent TZS 20 to B\n":      2,
		"You sent TZS 10 to A\r\n\r\nReceived TZS 5 from B": 2,
		"You sent TZS 10\nto A\nBalance TZS 5":              1,
		" \n\n \n":                                          0,
	} {
		if got := split(text); len(got) != want {
			t.Errorf("%q gave %d: %q", text, len(got), got)
		}
	}
}

// The longest text that may be sent must not keep the server busy.
func TestLongTextIsQuick(t *testing.T) {
	start := time.Now()
	for _, part := range []string{"to a ", "TZS 1 ", "your code ", "1 ", "salio ", "ref A1", "\n"} {
		long := strings.Repeat(part, maxPaste/len(part))
		split(long)
		read(long[:maxBody], zone, clock)
		secret(long[:maxBody])
	}
	if took := time.Since(start); took > 3*time.Second {
		t.Errorf("took %s", took)
	}
}

func FuzzRead(f *testing.F) {
	for _, seed := range []string{"", "TZS", "TZS 99999999999999999999", "sent TZS 1,,2.5 to  on 99/99/9999 25:61", strings.Repeat("salio TZS 1 ", 300), "\xff\xfe TZS 5 sent to \xf0"} {
		f.Add(seed)
	}
	f.Fuzz(func(t *testing.T, text string) {
		for _, one := range append(split(text), text) {
			if len(one) > 4*maxBody {
				continue // refused before it is read
			}
			got := read(one, zone, clock)
			if got.Amount < 0 || got.Fee < 0 || got.Levy < 0 || (got.Balance != nil && *got.Balance < 0) {
				t.Errorf("below zero: %+v", got)
			}
			if utf8.ValidString(one) && !utf8.ValidString(got.Party) {
				t.Errorf("broken name: %q", got.Party)
			}
			secret(one)
		}
	})
}
