package statements

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/modules/wealth"
	"financial-system/backend/internal/platform/audit"
	"financial-system/backend/internal/platform/database"
	"financial-system/backend/internal/platform/ratelimit"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const (
	maxYears    = 5
	previewRows = 500
)

// Request names a statement. ID is an account, investment, goal or debt.
type Request struct {
	Type, ID, From, To string
}

type query struct {
	id          string
	first, last time.Time
	location    *time.Location
}

func (r Request) query() (q query, err error) {
	fields := request.Fields{}
	first, okFirst := request.Day(r.From)
	last, okLast := request.Day(r.To)
	switch {
	case !okFirst:
		fields.Add("from", "Choose a valid day")
	case !okLast:
		fields.Add("to", "Choose a valid day")
	case last.Before(first):
		fields.Add("to", "This is before the first day")
	case !last.Before(first.AddDate(maxYears, 0, 0)):
		fields.Add("from", "Choose five years or less")
	}
	if r.ID != "" && !request.IsID(r.ID) {
		fields.Add("id", "Choose from the list")
	}
	return query{id: r.ID, first: first, last: last}, fields.Err()
}

type Service struct {
	db      *gorm.DB
	ledger  *ledger.Service
	wealth  *wealth.Service
	exports *ratelimit.Limiter
	now     func() time.Time
}

func NewService(db *gorm.DB, money *ledger.Service, belongings *wealth.Service) *Service {
	return &Service{db: db, ledger: money, wealth: belongings, exports: ratelimit.New(30, 10*time.Minute), now: time.Now}
}

// UseClock replaces the time in tests.
func (s *Service) UseClock(now func() time.Time) { s.now = now }

func (s *Service) report(ctx context.Context, userID string, req Request) (*Report, error) {
	build, known := builders[req.Type]
	if !known {
		return nil, errUnknownType
	}
	q, err := req.query()
	if err != nil {
		return nil, err
	}
	r := &Report{Type: req.Type, From: req.From, To: req.To, Rows: [][]any{}}
	err = database.InUserTx(ctx, s.db, userID, false, func(tx *gorm.DB) error {
		settings, err := identity.LoadSettings(ctx, tx)
		if err != nil {
			return err
		}
		if q.location, err = settings.Location(); err != nil {
			return fmt.Errorf("load time zone: %w", err)
		}
		r.Owner, r.Currency, r.MadeAt = settings.Name, settings.Currency, s.now().In(q.location)
		return build(s, ctx, tx, r, q)
	})
	return r, err
}

// Preview gives the screen the first rows, with the totals of all of them.
func (s *Service) Preview(ctx context.Context, userID string, req Request) (*Report, error) {
	r, err := s.report(ctx, userID, req)
	if err != nil {
		return nil, err
	}
	r.Rows = r.Rows[:min(len(r.Rows), previewRows)]
	return r, nil
}

type File struct {
	Name, Type string
	Content    []byte
}

// Export writes the file and records that it left the system.
func (s *Service) Export(ctx context.Context, userID string, req Request, format string) (File, error) {
	kind, err := contentType(format)
	if err != nil {
		return File{}, err
	}
	if !s.exports.Allow(userID) {
		return File{}, response.ErrTooMany
	}
	r, err := s.report(ctx, userID, req)
	if err != nil {
		return File{}, err
	}
	write := map[string]func(io.Writer, *Report) error{
		"csv": writeCSV, "xlsx": writeExcel, "pdf": func(w io.Writer, r *Report) error { return writePDF(w, r, nil) },
	}[format]
	var content bytes.Buffer
	if err := write(&content, r); err != nil {
		return File{}, err
	}
	err = database.InUserTx(ctx, s.db, userID, true, func(tx *gorm.DB) error {
		return audit.Record(ctx, tx, userID, "statement.export", req.Type, req.ID)
	})
	return File{Name: r.fileName() + "." + format, Type: kind, Content: content.Bytes()}, err
}
