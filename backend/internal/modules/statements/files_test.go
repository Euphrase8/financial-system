package statements

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"
)

// sample is a statement of n entries. Every third entry is income.
func sample(n int) *Report {
	zone := time.FixedZone("EAT", 3*3600)
	r := &Report{
		Type: "account", Title: "CRDB", Owner: "Asha Müller-Ngowi", Currency: "TZS", From: "2026-01-01", To: "2026-12-31", MadeAt: time.Date(2026, 12, 28, 12, 0, 0, 0, zone),
		Columns: []Column{date("Date and time"), words("reference", "Reference", 1.1), words("from", "From", 0.95), words("to", "To", 0.95), words("category", "Category", 1.05),
			words("purpose", "Purpose", 1.3), words("note", "Note", 1.3), words("source", "Entered", 0.8), money("fee", "Fee in it"), money("in", "In"), money("out", "Out"), money("balance", "Balance")},
	}
	balance, in, out := int64(100_000_050), int64(0), int64(0)
	for i := range n {
		moved, note := int64(-1_234_500), "Duka la mama Ńdéwê, €5 “sawa”"
		if i%3 == 0 {
			moved, note = 5_000_025, "=SUM(A1:A9)"
		}
		if i%7 == 0 {
			note = "Paid for food, water and transport for the whole family during the long trip to Moshi and back again, with extra words so that it cannot fit"
		}
		balance += moved
		in, out = in+max(0, moved), out+max(0, -moved)
		came, went := inOut(moved)
		r.Rows = append(r.Rows, []any{time.Date(2026, 1, 1, 8, i*100, 0, 0, zone), fmt.Sprintf("CI26%06d", i), "CRDB", "M-Pesa", "Food", "Shop", note, "By hand", amount(50_000), came, went, balance})
	}
	r.Summary = summary(100_000_050, balance, in, out)
	r.total(balance)
	return r
}

func TestEveryFileHasTheSameTotals(t *testing.T) {
	r := sample(40)
	in, out, closing := r.Totals[9].(int64), r.Totals[10].(int64), r.Totals[11].(int64)
	if 100_000_050+in-out != closing {
		t.Fatalf("opening + in - out = %d, closing %d", 100_000_050+in-out, closing)
	}

	var text bytes.Buffer
	if err := writeCSV(&text, r); err != nil {
		t.Fatal(err)
	}
	reader := csv.NewReader(strings.NewReader(strings.TrimPrefix(text.String(), "\ufeff")))
	reader.FieldsPerRecord = -1
	lines, err := reader.ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	last := lines[len(lines)-1]
	if last[9] != plain(in) || last[10] != plain(out) || last[11] != plain(closing) {
		t.Errorf("csv totals %v", last)
	}
	if !strings.Contains(text.String(), "'=SUM(A1:A9)") || !strings.Contains(text.String(), "Ńdéwê, €5 “sawa”") || !strings.Contains(text.String(), disclaimer) {
		t.Error("csv text is unsafe or changed")
	}

	var sheet bytes.Buffer
	if err := writeExcel(&sheet, r); err != nil {
		t.Fatal(err)
	}
	book, err := excelize.OpenReader(&sheet)
	if err != nil {
		t.Fatal(err)
	}
	defer book.Close()
	rows, err := book.GetRows("Statement", excelize.Options{RawCellValue: true})
	if err != nil {
		t.Fatal(err)
	}
	total := rows[len(rows)-1]
	for i, want := range map[int]int64{9: in, 10: out, 11: closing} {
		if got, err := strconv.ParseFloat(total[i], 64); err != nil || int64(got*100+0.5) != want {
			t.Errorf("excel total %d: %s, want %d", i, total[i], want)
		}
	}
	first := len(rows) - 40
	if kind, _ := book.GetCellType("Statement", fmt.Sprintf("J%d", first)); kind != excelize.CellTypeUnset && kind != excelize.CellTypeNumber {
		t.Errorf("amount is stored as %v", kind)
	}
	if when, err := strconv.ParseFloat(rows[first-1][0], 64); err != nil || when < 46_000 {
		t.Errorf("moment is not a date: %q", rows[first-1][0])
	}
	if formula, _ := book.GetCellFormula("Statement", fmt.Sprintf("G%d", first+3)); formula != "" {
		t.Errorf("a note became the formula %q", formula)
	}

	var drawn []string
	if err := writePDF(&bytes.Buffer{}, r, func(text string) { drawn = append(drawn, text) }); err != nil {
		t.Fatal(err)
	}
	for _, want := range []int64{in, out, closing} {
		if !slices.Contains(drawn, readable(want, true)) {
			t.Errorf("pdf lacks %s", readable(want, true))
		}
	}
}

func TestLongPDF(t *testing.T) {
	r := sample(3_000)
	var file bytes.Buffer
	heads, pages := 0, 0
	start := time.Now()
	err := writePDF(&file, r, func(text string) {
		if text == "Reference" {
			heads++
		}
		if strings.HasPrefix(text, "Page ") {
			pages++
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	if pages < 30 || heads != pages {
		t.Errorf("%d pages, %d headers", pages, heads)
	}
	t.Logf("%d pages, %d KB, %s", pages, file.Len()/1024, time.Since(start))
	if folder := os.Getenv("STATEMENT_SAMPLES"); folder != "" {
		short := sample(45)
		for name, write := range map[string]func(*bytes.Buffer) error{
			"long.pdf": func(b *bytes.Buffer) error { return writePDF(b, r, nil) }, "short.pdf": func(b *bytes.Buffer) error { return writePDF(b, short, nil) },
			"short.xlsx": func(b *bytes.Buffer) error { return writeExcel(b, short) }, "short.csv": func(b *bytes.Buffer) error { return writeCSV(b, short) },
		} {
			var content bytes.Buffer
			if err := write(&content); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(folder, name), content.Bytes(), 0o600); err != nil {
				t.Fatal(err)
			}
		}
	}
}

func TestAmountsAsText(t *testing.T) {
	for minor, want := range map[int64][2]string{
		0: {"0.00", "0"}, 5: {"0.05", "0"}, -5: {"-0.05", "-0"}, 125_000_050: {"1250000.50", "1,250,000"}, -100_000: {"-1000.00", "-1,000"}, 99_900: {"999.00", "999"},
	} {
		if plain(minor) != want[0] || readable(minor, false) != want[1] {
			t.Errorf("%d: %s, %s", minor, plain(minor), readable(minor, false))
		}
	}
	for _, risky := range []string{"=1", "+1", "-1", "@a", "\t=1"} {
		if safeText(risky) != "'"+risky {
			t.Errorf("%q is not safe", risky)
		}
	}
}
