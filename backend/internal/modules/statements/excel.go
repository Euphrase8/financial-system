package statements

import (
	"fmt"
	"io"
	"time"

	"github.com/xuri/excelize/v2"
)

// writeExcel keeps amounts as numbers and moments as dates, so formulas and sorting work.
func writeExcel(w io.Writer, r *Report) (err error) {
	file := excelize.NewFile()
	defer func() { _ = file.Close() }()
	const sheet = "Statement"
	if err := file.SetSheetName("Sheet1", sheet); err != nil {
		return fmt.Errorf("name sheet: %w", err)
	}
	format := "#,##0"
	if r.cents() {
		format = "#,##0.00"
	}
	day := "dd mmm yyyy hh:mm"
	style := func(s excelize.Style) int {
		id, failed := file.NewStyle(&s)
		if failed != nil && err == nil {
			err = failed
		}
		return id
	}
	line := []excelize.Border{{Type: "bottom", Color: "999999", Style: 1}}
	above := []excelize.Border{{Type: "top", Color: "999999", Style: 1}}
	bold := &excelize.Font{Bold: true}
	styles := struct{ title, head, headMoney, money, date, total, totalMoney int }{
		title: style(excelize.Style{Font: &excelize.Font{Bold: true, Size: 14}}),
		head:  style(excelize.Style{Font: bold, Border: line}), headMoney: style(excelize.Style{Font: bold, Border: line, Alignment: &excelize.Alignment{Horizontal: "right"}}),
		money: style(excelize.Style{CustomNumFmt: &format}), date: style(excelize.Style{CustomNumFmt: &day}),
		total: style(excelize.Style{Font: bold, Border: above}), totalMoney: style(excelize.Style{Font: bold, Border: above, CustomNumFmt: &format}),
	}
	if err != nil {
		return fmt.Errorf("excel styles: %w", err)
	}

	stream, err := file.NewStreamWriter(sheet)
	if err != nil {
		return fmt.Errorf("open sheet: %w", err)
	}
	for i, column := range r.Columns {
		if err := stream.SetColWidth(i+1, i+1, 6+column.wide*11); err != nil {
			return fmt.Errorf("set width: %w", err)
		}
	}
	at := 0
	add := func(cells ...any) error {
		at++
		if err := stream.SetRow(fmt.Sprintf("A%d", at), cells); err != nil {
			return fmt.Errorf("write row %d: %w", at, err)
		}
		return nil
	}
	head := [][]any{{excelize.Cell{StyleID: styles.title, Value: r.Title}}, {r.Owner}, {r.From + " to " + r.To, r.Currency}, {disclaimer}, {}}
	for _, fact := range r.Summary {
		head = append(head, []any{fact.Label, excelize.Cell{StyleID: styles.money, Value: float64(fact.Amount) / 100}})
	}
	head = append(head, []any{})
	frozen := len(head) + 1
	if err := stream.SetPanes(&excelize.Panes{Freeze: true, YSplit: frozen, TopLeftCell: fmt.Sprintf("A%d", frozen+1), ActivePane: "bottomLeft"}); err != nil {
		return fmt.Errorf("freeze header: %w", err)
	}
	labels := make([]any, len(r.Columns))
	for i, column := range r.Columns {
		labels[i] = excelize.Cell{StyleID: styles.head, Value: column.Label}
		if column.Kind == Money {
			labels[i] = excelize.Cell{StyleID: styles.headMoney, Value: column.Label}
		}
	}
	for _, cells := range append(head, labels) {
		if err := add(cells...); err != nil {
			return err
		}
	}
	for _, row := range r.Rows {
		if err := add(excelCells(row, styles.money, styles.date, 0)...); err != nil {
			return err
		}
	}
	if err := add(excelCells(r.Totals, styles.totalMoney, styles.total, styles.total)...); err != nil {
		return err
	}
	if err := stream.Flush(); err != nil {
		return fmt.Errorf("finish sheet: %w", err)
	}
	if err := file.Write(w); err != nil {
		return fmt.Errorf("write excel: %w", err)
	}
	return nil
}

func excelCells(row []any, money, date, text int) []any {
	cells := make([]any, len(row))
	for i, cell := range row {
		switch value := cell.(type) {
		case int64:
			cells[i] = excelize.Cell{StyleID: money, Value: float64(value) / 100}
		case time.Time:
			// The sheet has no time zones, so it gets the clock of the person.
			clock := time.Date(value.Year(), value.Month(), value.Day(), value.Hour(), value.Minute(), 0, 0, time.UTC)
			cells[i] = excelize.Cell{StyleID: date, Value: clock}
		case string:
			cells[i] = excelize.Cell{StyleID: text, Value: value}
		default:
			cells[i] = excelize.Cell{StyleID: text}
		}
	}
	return cells
}
