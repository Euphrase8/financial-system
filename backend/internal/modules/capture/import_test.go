package capture

import (
	"bytes"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"

	"financial-system/backend/internal/platform/response"
)

func parse(t *testing.T, table [][]string) ([]movement, []RowError) {
	t.Helper()
	columns := findColumns(table)
	if !columns.clear() {
		t.Fatalf("columns are not clear: %+v", columns)
	}
	return movements(table, columns, zone, clock)
}

// The layouts are invented, like the messages in reader_test.go.
func TestReadsStatements(t *testing.T) {
	for name, one := range map[string]struct {
		text    string
		amounts []int64
		first   string
		closing int64
	}{
		"debit and credit": {"CRDB BANK\nName;ASHA\n\nTransaction Date;Value Date;Details;Debit (TZS);Credit (TZS);Balance\n" +
			"01/12/2026;01/12/2026;Opening balance;;;1,000.00\n02/12/2026;02/12/2026;\"ATM; Mlimani\";200.00;0.00;800.00\n15/12/2026;15/12/2026;Salary;-;5,000.50;5,800.50\n;;Total;200.00;5,000.50;\n",
			[]int64{-20_000, 500_050}, "2026-12-02", 580_050},
		"signed, newest first": {"Receipt No.,Completion Time,Details,Amount,Balance\nAB1,2026-12-27 18:30:00,Shop,-500,1500\nAB0,2026-12-27 08:00:00,From Juma,2000.00,2000\n",
			[]int64{-50_000, 200_000}, "2026-12-27", 150_000},
		"named months": {"Tarehe\tMaelezo\tKiasi\tSalio\n27-Dec-26\tDuka\t1,500 DR\t100\n28 December 2026\tMalipo\t(20)\t80\n", []int64{-150_000, -2_000}, "2026-12-27", 8_000},
		"month first":  {"Date,Description,Debit,Credit\n12/02/2026,A,1,\n12/27/2026,B,,2\n", []int64{-100, 200}, "2026-12-02", -1},
	} {
		table, err := readTable([]byte(one.text))
		if err != nil {
			t.Fatal(name, err)
		}
		list, broken := parse(t, table)
		if len(broken) > 0 || len(list) != len(one.amounts) {
			t.Fatalf("%s: %+v, broken %+v", name, list, broken)
		}
		for i, want := range one.amounts {
			if list[i].Amount != want {
				t.Errorf("%s row %d: %d, want %d", name, i, list[i].Amount, want)
			}
		}
		if got := list[0].OccurredAt.Format(time.DateOnly); got != one.first {
			t.Errorf("%s: first day %s", name, got)
		}
		if end := closing(list, clock); (end == nil) != (one.closing < 0) || (end != nil && end.Balance != one.closing) {
			t.Errorf("%s: closing %+v", name, end)
		}
	}
}

func TestReadsExcelDatesAndNumbers(t *testing.T) {
	book := excelize.NewFile()
	for cell, value := range map[string]any{
		"A3": "Date", "B3": "Narration", "C3": "Withdrawals", "D3": "Deposits", "E3": "Balance",
		"A4": time.Date(2026, 12, 20, 0, 0, 0, 0, time.UTC), "B4": "Luku", "C4": 0.1 + 0.2, "E4": 10,
		"A5": time.Date(2026, 12, 21, 14, 30, 0, 0, time.UTC), "B5": "Mshahara", "D5": 1_250_000.5, "E5": 1_250_010.5,
	} {
		if err := book.SetCellValue("Sheet1", cell, value); err != nil {
			t.Fatal(err)
		}
	}
	var content bytes.Buffer
	if err := book.Write(&content); err != nil {
		t.Fatal(err)
	}
	table, err := readTable(content.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	list, broken := parse(t, table)
	if len(broken) != 0 || len(list) != 2 || list[0].Amount != -30 || list[1].Amount != 125_000_050 || list[1].Line != 5 {
		t.Fatalf("%+v %+v", list, broken)
	}
	if got := list[1].OccurredAt.Format(momentText); got != "2026-12-21 14:30" || list[0].OccurredAt.Hour() != 12 {
		t.Errorf("moments: %s, %s", list[0].OccurredAt, got)
	}
}

func TestBrokenRowsNameTheirLine(t *testing.T) {
	table, _ := readTable([]byte("Date,Details,Debit,Credit\n32/12/2026,A,1,\n01/12/2026,B,abc,\n01/12/2026,C,1,1\n01/12/2027,D,1,\n,E,5,\n"))
	_, broken := parse(t, table)
	var lines []int
	for _, one := range broken {
		lines = append(lines, one.Line)
	}
	if fmt.Sprint(lines) != "[2 3 4 5 6]" {
		t.Errorf("%+v", broken)
	}
}

func TestRefusesOtherFiles(t *testing.T) {
	big := "Date,Details,Amount\n" + strings.Repeat("01/12/2026,A,1\n", 5_100)
	for name, content := range map[string][]byte{
		"empty": nil, "program": []byte("MZ\x90\x00\x03\x00"), "pdf": []byte("%PDF-1.7"), "old excel": {0xD0, 0xCF, 0x11, 0xE0, 1}, "broken zip": []byte("PK\x03\x04nothing"), "rows": []byte(big),
		"6 MB": bytes.Repeat([]byte("a"), 6<<20),
	} {
		var safe *response.Error
		if _, err := readTable(content); !errors.As(err, &safe) || safe.Fields["file"] == "" {
			t.Errorf("%s: %v", name, err)
		}
	}
	table, _ := readTable([]byte("one,two\n1,2\n"))
	if findColumns(table).clear() {
		t.Error("unknown headings are not clear")
	}
}

func FuzzCells(f *testing.F) {
	f.Add("1,250.00 CR", "27/12/2026 10:00")
	f.Add("(5)", "46023.5")
	f.Fuzz(func(t *testing.T, amount, day string) {
		cellAmount(amount)
		cellMoment(day, true, zone)
		cellMoment(day, false, zone)
	})
}
