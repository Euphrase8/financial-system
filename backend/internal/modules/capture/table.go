package capture

import (
	"bytes"
	"encoding/csv"
	"errors"
	"io"
	"strings"
	"unicode/utf8"

	"github.com/xuri/excelize/v2"

	"financial-system/backend/internal/platform/response"
)

const (
	maxFile = 5 << 20
	maxRows = 5_000
	// headerWithin is how far down the heading may stand, below the name and address.
	headerWithin = 60
	maxColumns   = 60
)

func fileError(message string) error {
	return response.Invalid(map[string]string{"file": message})
}

// readTable gives the cells of a CSV or Excel file as text.
func readTable(content []byte) ([][]string, error) {
	switch {
	case len(content) == 0:
		return nil, fileError("The file is empty")
	case len(content) > maxFile:
		return nil, fileError("The file is larger than 5 MB")
	case bytes.HasPrefix(content, []byte("PK\x03\x04")):
		return readExcel(content)
	case bytes.HasPrefix(content, []byte("%PDF")):
		return nil, fileError("PDF statements cannot be read yet. Download the statement as CSV or Excel.")
	case bytes.HasPrefix(content, []byte{0xD0, 0xCF, 0x11, 0xE0}):
		return nil, fileError("This is an old Excel file. Save it as .xlsx or CSV first.")
	case bytes.IndexByte(content, 0) >= 0:
		return nil, fileError("Choose a CSV or Excel file")
	}
	return readCSV(content)
}

func tooMany() error { return fileError("The file has more than 5,000 rows. Choose a shorter period.") }

func readExcel(content []byte) ([][]string, error) {
	// The limits stop a small file that grows without end when it is opened.
	book, err := excelize.OpenReader(bytes.NewReader(content), excelize.Options{RawCellValue: true, UnzipSizeLimit: 64 << 20, UnzipXMLSizeLimit: 32 << 20})
	if err != nil {
		return nil, fileError("This Excel file cannot be opened")
	}
	defer func() { _ = book.Close() }()
	rows, err := book.Rows(book.GetSheetName(book.GetActiveSheetIndex()))
	if err != nil {
		return nil, fileError("This Excel file cannot be opened")
	}
	defer func() { _ = rows.Close() }()
	var table [][]string
	for rows.Next() {
		cells, err := rows.Columns()
		if err != nil {
			return nil, fileError("This Excel file cannot be opened")
		}
		if len(table) >= maxRows+headerWithin {
			return nil, tooMany()
		}
		table = append(table, cells[:min(len(cells), maxColumns)])
	}
	return table, nil
}

func readCSV(content []byte) ([][]string, error) {
	text := strings.TrimPrefix(string(content), "\ufeff")
	if !utf8.ValidString(text) {
		// Older programs write one byte for each letter.
		letters := make([]rune, len(content))
		for i, letter := range content {
			letters[i] = rune(letter)
		}
		text = string(letters)
	}
	sample := text[:min(len(text), 20_000)]
	comma := ','
	for _, one := range []rune{';', '\t', '|'} {
		if strings.Count(sample, string(one)) > strings.Count(sample, string(comma)) {
			comma = one
		}
	}
	reader := csv.NewReader(strings.NewReader(text))
	reader.Comma, reader.FieldsPerRecord, reader.LazyQuotes = comma, -1, true
	var table [][]string
	for {
		cells, err := reader.Read()
		if errors.Is(err, io.EOF) {
			return table, nil
		}
		if err != nil {
			return nil, fileError("This CSV file cannot be read")
		}
		if len(table) >= maxRows+headerWithin {
			return nil, tooMany()
		}
		table = append(table, cells[:min(len(cells), maxColumns)])
	}
}
