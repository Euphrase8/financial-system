package statements

import (
	"encoding/csv"
	"fmt"
	"io"
	"strings"
	"time"
)

const momentFormat = "2006-01-02 15:04"

// safeText stops a spreadsheet from running text as a formula.
func safeText(text string) string {
	if text != "" && strings.ContainsRune("=+-@\t\r", rune(text[0])) {
		return "'" + text
	}
	return text
}

func csvCell(cell any) string {
	switch value := cell.(type) {
	case int64:
		return plain(value)
	case time.Time:
		return value.Format(momentFormat)
	case string:
		return safeText(value)
	}
	return ""
}

// writeCSV gives the summary, an empty line, then the table.
func writeCSV(w io.Writer, r *Report) error {
	// The mark makes Excel read every letter correctly.
	if _, err := io.WriteString(w, "\ufeff"); err != nil {
		return fmt.Errorf("write csv: %w", err)
	}
	file := csv.NewWriter(w)
	lines := [][]string{{safeText(r.Title)}, {safeText(r.Owner)}, {"From", r.From, "To", r.To}, {"Currency", r.Currency}, {disclaimer}}
	for _, fact := range r.Summary {
		lines = append(lines, []string{fact.Label, plain(fact.Amount)})
	}
	head := make([]string, len(r.Columns))
	for i, column := range r.Columns {
		head[i] = column.Label
	}
	lines = append(lines, []string{""}, head)
	for _, row := range append(r.Rows[:len(r.Rows):len(r.Rows)], r.Totals) {
		line := make([]string, len(row))
		for i, cell := range row {
			line[i] = csvCell(cell)
		}
		lines = append(lines, line)
	}
	if err := file.WriteAll(lines); err != nil {
		return fmt.Errorf("write csv: %w", err)
	}
	return nil
}
