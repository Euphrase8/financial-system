package statements

import (
	"fmt"
	"io"
	"strings"
	"time"

	"github.com/go-pdf/fpdf"
	"golang.org/x/image/font/gofont/gobold"
	"golang.org/x/image/font/gofont/goregular"
)

const (
	margin     = 12.0
	textSize   = 7.5
	lineHeight = 3.6
	cellGap    = 1.6
	maxLines   = 3 // a longer note ends with dots; Excel and CSV have it whole
)

// paper writes text through one place, so tests can see all of it.
type paper struct {
	*fpdf.Fpdf
	drawn func(text string)
}

// readableText keeps only letters that a PDF font can hold.
func readableText(text string) string {
	return strings.Map(func(letter rune) rune {
		if letter > 0xFFFF {
			return '?'
		}
		if letter < 32 {
			return ' '
		}
		return letter
	}, text)
}

func (p *paper) at(x, y, width float64, align, text string) {
	text = readableText(text)
	if p.drawn != nil {
		p.drawn(text)
	}
	p.SetXY(x, y)
	p.CellFormat(width, lineHeight, text, "", 0, align, false, 0, "")
}

const logoSize = 10.5

// logo draws the mark of the app as lines, so it stays sharp in print. The drawing is that of docs/logo.svg.
func (p *paper) logo(x, y float64) {
	const unit = logoSize / 304
	line := func(points ...float64) {
		for i := 0; i < len(points); i += 2 {
			across, down := x+(points[i]-108)*unit, y+(points[i+1]-104)*unit
			if i == 0 {
				p.MoveTo(across, down)
			} else {
				p.LineTo(across, down)
			}
		}
		p.DrawPath("D")
	}
	p.SetLineWidth(40 * unit)
	p.SetLineCapStyle("round")
	p.SetLineJoinStyle("round")
	p.SetDrawColor(166, 168, 173)
	line(136, 376, 376, 376)
	p.SetDrawColor(19, 113, 58)
	line(136, 296, 216, 224, 272, 272, 376, 144)
	line(304, 136, 384, 136, 384, 216)
	p.SetLineCapStyle("butt")
	p.SetLineJoinStyle("miter")
}

// lines breaks text to a width, between words where it can.
func (p *paper) lines(text string, width float64) []string {
	var lines []string
	current := ""
	fits := func(text string) bool { return p.GetStringWidth(text) <= width }
	for _, word := range strings.Fields(readableText(text)) {
		joined := strings.TrimSpace(current + " " + word)
		if fits(joined) {
			current = joined
			continue
		}
		if current != "" {
			lines = append(lines, current)
		}
		letters := []rune(word)
		for !fits(string(letters)) && len(letters) > 1 {
			cut := len(letters) - 1
			for cut > 1 && !fits(string(letters[:cut])) {
				cut--
			}
			lines = append(lines, string(letters[:cut]))
			letters = letters[cut:]
		}
		current = string(letters)
	}
	if current != "" || len(lines) == 0 {
		lines = append(lines, current)
	}
	if len(lines) > maxLines {
		last := []rune(lines[maxLines-1])
		for len(last) > 0 && !fits(string(last)+"…") {
			last = last[:len(last)-1]
		}
		lines = append(lines[:maxLines-1:maxLines-1], string(last)+"…")
	}
	return lines
}

func writePDF(w io.Writer, r *Report, drawn func(text string)) error {
	orientation := "P"
	if len(r.Columns) > 7 {
		orientation = "L"
	}
	p := &paper{Fpdf: fpdf.New(orientation, "mm", "A4", ""), drawn: drawn}
	p.AddUTF8FontFromBytes("go", "", goregular.TTF)
	p.AddUTF8FontFromBytes("go", "B", gobold.TTF)
	p.SetMargins(margin, margin, margin)
	p.SetAutoPageBreak(false, 0)
	p.SetCellMargin(0)
	p.AliasNbPages("{pages}")
	p.SetTitle(r.fileName(), true)
	p.SetCreator("Financial System", true)
	width, height := p.GetPageSize()
	inner, bottom := width-2*margin, height-margin-8

	var shares float64
	for _, column := range r.Columns {
		shares += column.wide
	}
	left, wide := make([]float64, len(r.Columns)), make([]float64, len(r.Columns))
	x := margin
	for i, column := range r.Columns {
		left[i], wide[i] = x, inner*column.wide/shares
		x += wide[i]
	}
	cents := r.cents()
	rule := func(y float64, shade int) {
		p.SetDrawColor(shade, shade, shade)
		p.SetLineWidth(0.15)
		p.Line(margin, y, width-margin, y)
	}
	y := 0.0
	head := func() {
		p.SetFont("go", "B", textSize)
		p.SetTextColor(90, 90, 98)
		for i, column := range r.Columns {
			p.at(left[i], y, wide[i]-cellGap, align(column), column.Label)
		}
		y += lineHeight + 1.4
		rule(y, 120)
		y += 1.4
		p.SetFont("go", "", textSize)
		p.SetTextColor(24, 24, 27)
	}
	p.SetHeaderFunc(func() {
		p.SetFont("go", "", textSize)
		p.SetTextColor(90, 90, 98)
		p.at(margin, margin, inner/2, "L", r.Title+", "+r.From+" to "+r.To)
		p.at(margin+inner/2, margin, inner/2, "R", disclaimer)
		y = margin + lineHeight + 4
	})
	p.SetFooterFunc(func() {
		p.SetFont("go", "", textSize)
		p.SetTextColor(90, 90, 98)
		p.at(margin, height-margin-2, inner/2, "L", "Made "+r.MadeAt.Format("2 January 2006, 15:04"))
		p.at(margin+inner/2, height-margin-2, inner/2, "R", fmt.Sprintf("Page %d of {pages}", p.PageNo()))
	})

	p.AddPage()
	p.SetTextColor(24, 24, 27)
	p.SetFont("go", "B", 17)
	const beside = logoSize + 3.5
	p.logo(margin, y+1.2)
	p.at(margin+beside, y+2, inner-beside, "L", r.Title)
	p.SetFont("go", "", 9)
	p.SetTextColor(90, 90, 98)
	p.at(margin+beside, y+9, inner-beside, "L", strings.Trim(r.Owner+", "+period(r)+", amounts in "+r.Currency, ", "))
	y += 18
	p.summary(r, y, inner, cents)
	y += 14
	head()

	draw := func(row []any) {
		cells, tall := make([][]string, len(row)), 1
		for i, cell := range row {
			switch value := cell.(type) {
			case int64:
				cells[i] = []string{readable(value, cents)}
			case time.Time:
				cells[i] = []string{value.Format("02 Jan 2006 15:04")}
			case string:
				cells[i] = p.lines(value, wide[i]-cellGap)
			}
			tall = max(tall, len(cells[i]))
		}
		need := float64(tall)*lineHeight + 1.8
		if y+need > bottom {
			p.AddPage()
			head()
		}
		for i, lines := range cells {
			for n, text := range lines {
				p.at(left[i], y+float64(n)*lineHeight, wide[i]-cellGap, align(r.Columns[i]), text)
			}
		}
		y += need
		rule(y-0.9, 225)
	}
	for _, row := range r.Rows {
		draw(row)
	}
	if y+lineHeight+4 > bottom {
		p.AddPage()
		head()
	}
	rule(y, 120)
	y += 1.4
	p.SetFont("go", "B", textSize)
	draw(r.Totals)
	if err := p.Output(w); err != nil {
		return fmt.Errorf("write pdf: %w", err)
	}
	return nil
}

func align(column Column) string {
	if column.Kind == Money {
		return "R"
	}
	return "L"
}

func period(r *Report) string {
	show := func(day string) string {
		value, err := time.Parse(time.DateOnly, day)
		if err != nil {
			return day
		}
		return value.Format("2 January 2006")
	}
	return show(r.From) + " to " + show(r.To)
}

// summary puts the figures side by side, over one line.
func (p *paper) summary(r *Report, y, inner float64, cents bool) {
	if len(r.Summary) == 0 {
		return
	}
	each := inner / float64(max(4, len(r.Summary)))
	for i, fact := range r.Summary {
		x := margin + float64(i)*each
		p.SetFont("go", "", textSize)
		p.SetTextColor(90, 90, 98)
		p.at(x, y, each-cellGap, "L", fact.Label)
		p.SetFont("go", "B", 10.5)
		p.SetTextColor(24, 24, 27)
		p.at(x, y+4.4, each-cellGap, "L", readable(fact.Amount, cents))
	}
}
