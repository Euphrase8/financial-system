package statements

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/ledger"
	"financial-system/backend/internal/platform/response"
)

// builders make the rows of each type. Every one keeps opening + in - out = closing.
var builders = map[string]func(*Service, context.Context, *gorm.DB, *Report, query) error{
	"account": (*Service).account, "all": (*Service).all, "month": (*Service).month, "investment": (*Service).investment,
	"akiba": (*Service).akiba, "fees": (*Service).fees, "debts": (*Service).debts,
}

func named(place *ledger.Named) string {
	if place == nil {
		return ""
	}
	return place.Name
}

var sources = map[string]string{"manual": "By hand", "sms": "SMS", "import": "Imported", "receipt": "Receipt", "system": "System"}

var typeNames = map[string]string{
	"opening": "Opening balance", "transfer": "Transfer", "adjustment": "Unexplained", "investment": "Investment", "debt": "Debt", "income": "Income", "expense": "Expense",
}

// purpose names an entry the way the app does.
func purpose(one ledger.TransactionResponse) string {
	if one.Payee != "" {
		return one.Payee
	}
	return typeNames[one.Type]
}

func summary(opening, closing, in, out int64) []Fact {
	return []Fact{{"Opening balance", opening}, {"Money in", in}, {"Money out", out}, {"Closing balance", closing}}
}

func (s *Service) account(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	accounts, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return err
	}
	if q.id == "" {
		return response.Invalid(map[string]string{"id": "Choose an account"})
	}
	at := slices.IndexFunc(accounts, func(one ledger.AccountResponse) bool { return one.ID == q.id })
	if at < 0 {
		return response.ErrNotFound
	}
	r.Title = accounts[at].Name
	return s.movements(ctx, tx, r, q)
}

func (s *Service) all(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	r.Title, q.id = "All accounts", ""
	return s.movements(ctx, tx, r, q)
}

// movements is the statement of one account, or of all together, where a transfer between
// own accounts moves only its fee.
func (s *Service) movements(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	opening, list, err := s.ledger.Movements(ctx, tx, ledger.AccountSide, q.id, q.first, q.last, q.location)
	if err != nil {
		return err
	}
	r.Columns = []Column{
		date("Date and time"), words("reference", "Reference", 1.1), words("from", "From", 0.95), words("to", "To", 0.95), words("category", "Category", 1.05),
		words("purpose", "Purpose", 1.3), words("note", "Note", 1.3), words("source", "Entered", 0.8), money("fee", "Fee in it"), money("in", "In"), money("out", "Out"), money("balance", "Balance"),
	}
	balance, in, out := opening, int64(0), int64(0)
	for _, one := range list {
		balance += one.Moved
		in, out = in+max(0, one.Moved), out+max(0, -one.Moved)
		reference := one.Reference
		fee := one.Fee
		if one.ToAccount != nil && one.ToAccount.ID == q.id {
			// The other account paid the fee.
			reference, fee = one.ToReference, 0
		}
		from, to := named(one.Account), named(one.ToAccount)
		if one.ToAccount == nil && one.Moved > 0 {
			from, to = "", from
		}
		came, went := inOut(one.Moved)
		r.Rows = append(r.Rows, []any{
			one.OccurredAt.In(q.location), reference, from, to, named(one.Category), purpose(one.TransactionResponse), one.Note, sources[one.Source], amount(fee), came, went, balance,
		})
	}
	r.Summary = summary(opening, balance, in, out)
	r.total(balance)
	return nil
}

// month groups the same movements by what they were for.
func (s *Service) month(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	r.Title = "Summary"
	opening, list, err := s.ledger.Movements(ctx, tx, ledger.AccountSide, "", q.first, q.last, q.location)
	if err != nil {
		return err
	}
	totals, err := s.ledger.Totals(ctx, tx, q.first, q.last, q.location)
	if err != nil {
		return err
	}
	before, moves, err := s.wealth.Reserved(ctx, tx, "", q.begin(), q.end())
	if err != nil {
		return err
	}
	r.Columns = []Column{words("group", "Group", 1), words("item", "For", 2), money("in", "In"), money("out", "Out")}
	add := func(group, item string, in, out int64) {
		if in != 0 || out != 0 {
			r.Rows = append(r.Rows, []any{group, item, amount(in), amount(out)})
		}
	}
	for _, one := range totals.Sources {
		add("Income", one.Name, one.Amount, 0)
	}
	for _, one := range totals.Spending {
		add("Spending", one.Name, 0, one.Amount)
	}
	add("Fees", "What providers charged", 0, totals.Fees)
	other := map[string][2]int64{}
	var in, out int64
	for _, one := range list {
		in, out = in+max(0, one.Moved), out+max(0, -one.Moved)
		moved := one.Moved + one.Fee // the fee stands in its own row
		if one.Type == "opening" || one.Type == "investment" || one.Type == "debt" {
			sum := other[one.Type]
			other[one.Type] = [2]int64{sum[0] + max(0, moved), sum[1] + max(0, -moved)}
		}
	}
	for _, kind := range []struct{ name, group, item string }{
		{"opening", "Opening", "Money in new accounts"}, {"investment", "Investment", "Paid in and money back"}, {"debt", "Debts", "Lent, borrowed and repaid"},
	} {
		add(kind.group, kind.item, other[kind.name][0], other[kind.name][1])
	}
	aside := int64(0)
	for _, one := range moves {
		aside += one.Amount
	}
	closing := opening + in - out
	r.Summary = append(summary(opening, closing, in, out), Fact{"Set aside in this period", aside}, Fact{"Free at the end", closing - before - aside})
	r.total(nil)
	return nil
}

func (s *Service) investment(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	_, found, err := s.wealth.Overview(ctx, tx)
	if err != nil {
		return err
	}
	titles, value := map[string]string{}, int64(0)
	r.Title = "Investments"
	for _, one := range found {
		titles[one.ID] = one.Title
		if q.id == "" || q.id == one.ID {
			value += one.Value
		}
	}
	if q.id != "" {
		if titles[q.id] == "" {
			return response.ErrNotFound
		}
		r.Title = titles[q.id]
	}
	opening, list, err := s.ledger.Movements(ctx, tx, ledger.InvestmentSide, q.id, q.first, q.last, q.location)
	if err != nil {
		return err
	}
	r.Columns = []Column{
		date("Date and time"), words("title", "Title", 1.6), words("account", "Account", 1.1), words("reference", "Reference", 1.1), words("note", "Note", 1.5),
		money("in", "Paid in"), money("out", "Money back"), money("balance", "In it"),
	}
	balance, in, out := opening, int64(0), int64(0)
	for _, one := range list {
		balance += one.Moved
		in, out = in+max(0, one.Moved), out+max(0, -one.Moved)
		paid, back := inOut(one.Moved)
		account := named(one.Account)
		if account == "" {
			account = "Before the app"
		}
		r.Rows = append(r.Rows, []any{one.OccurredAt.In(q.location), titles[one.PlaceID], account, one.Reference, one.Note, paid, back, balance})
	}
	r.Summary = []Fact{{"In it before", opening}, {"Paid in", in}, {"Money back", out}, {"In it at the end", balance}, {"Worth now", value}}
	r.total(balance)
	return nil
}

func (s *Service) akiba(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	goals, investments, err := s.wealth.Overview(ctx, tx)
	if err != nil {
		return err
	}
	r.Title = "Akiba"
	var target int64
	known := q.id == ""
	for _, one := range goals {
		if q.id != "" && one.ID != q.id {
			continue
		}
		if one.Target != nil && one.ArchivedAt == nil {
			target += *one.Target
		}
		if q.id != "" {
			known, r.Title = true, one.Name
		}
	}
	for _, one := range investments {
		if one.ID == q.id {
			known, r.Title = true, "Set aside for "+one.Title
		}
	}
	if !known {
		return response.ErrNotFound
	}
	opening, moves, err := s.wealth.Reserved(ctx, tx, q.id, q.begin(), q.end())
	if err != nil {
		return err
	}
	r.Columns = []Column{date("Date and time"), words("title", "For", 1.6), words("account", "Account", 1.1), words("note", "Note", 1.5), money("in", "Set aside"), money("out", "Used or released"), money("balance", "Held")}
	balance, in, out := opening, int64(0), int64(0)
	for _, one := range moves {
		balance += one.Amount
		in, out = in+max(0, one.Amount), out+max(0, -one.Amount)
		aside, used := inOut(one.Amount)
		r.Rows = append(r.Rows, []any{one.OccurredAt.In(q.location), one.Pot, one.Account, one.Note, aside, used, balance})
	}
	r.Summary = []Fact{{"Held before", opening}, {"Set aside", in}, {"Used or released", out}, {"Held at the end", balance}}
	if target > 0 {
		r.Summary = append(r.Summary, Fact{"Target", target})
	}
	r.total(balance)
	return nil
}

func (s *Service) fees(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	r.Title = "Fees"
	_, list, err := s.ledger.Movements(ctx, tx, ledger.AccountSide, "", q.first, q.last, q.location)
	if err != nil {
		return err
	}
	r.Columns = []Column{date("Date and time"), words("from", "Charged by", 1.1), words("to", "To", 1.1), words("purpose", "Purpose", 1.6), words("reference", "Reference", 1.1), money("amount", "Amount"), money("fee", "Fee")}
	charged := map[string]int64{}
	for _, one := range list {
		if one.Fee == 0 {
			continue
		}
		charged[named(one.Account)] += one.Fee
		r.Rows = append(r.Rows, []any{one.OccurredAt.In(q.location), named(one.Account), named(one.ToAccount), purpose(one.TransactionResponse), one.Reference, one.Amount, one.Fee})
	}
	r.total(nil)
	r.Summary = []Fact{{"All fees", r.Totals[len(r.Totals)-1].(int64)}}
	names := make([]string, 0, len(charged))
	for name := range charged {
		names = append(names, name)
	}
	slices.SortFunc(names, func(a, b string) int { return cmp.Or(cmp.Compare(charged[b], charged[a]), strings.Compare(a, b)) })
	for _, name := range names[:min(5, len(names))] {
		r.Summary = append(r.Summary, Fact{name, charged[name]})
	}
	return nil
}

func (s *Service) debts(ctx context.Context, tx *gorm.DB, r *Report, q query) error {
	found, err := s.wealth.DebtList(ctx, tx)
	if err != nil {
		return err
	}
	r.Title = "Debts"
	people, lent := map[string]string{}, map[string]bool{}
	for _, one := range found {
		people[one.ID], lent[one.ID] = one.Person, one.Direction == "lent"
	}
	if q.id != "" {
		if people[q.id] == "" {
			return response.ErrNotFound
		}
		r.Title = "Debt with " + people[q.id]
	}
	opening, list, err := s.ledger.Movements(ctx, tx, ledger.DebtSide, q.id, q.first, q.last, q.location)
	if err != nil {
		return err
	}
	r.Columns = []Column{
		date("Date and time"), words("person", "Person", 1.3), words("what", "What", 1.1), words("account", "Account", 1.1), words("note", "Note", 1.4),
		money("in", "You gave"), money("out", "You got"), money("balance", "Owed to you"),
	}
	balance, in, out := opening, int64(0), int64(0)
	for _, one := range list {
		balance += one.Moved
		in, out = in+max(0, one.Moved), out+max(0, -one.Moved)
		gave, got := inOut(one.Moved)
		what := "Repaid"
		if lent[one.PlaceID] == (one.Moved > 0) {
			what = map[bool]string{true: "Lent", false: "Borrowed"}[lent[one.PlaceID]]
		}
		r.Rows = append(r.Rows, []any{one.OccurredAt.In(q.location), people[one.PlaceID], what, named(one.Account), one.Note, gave, got, balance})
	}
	r.Summary = []Fact{{"Owed to you before", opening}, {"You gave", in}, {"You got", out}, {"Owed to you at the end", balance}}
	r.total(balance)
	return nil
}

func (q query) begin() time.Time {
	return time.Date(q.first.Year(), q.first.Month(), q.first.Day(), 0, 0, 0, 0, q.location)
}

func (q query) end() time.Time {
	return time.Date(q.last.Year(), q.last.Month(), q.last.Day()+1, 0, 0, 0, 0, q.location)
}

func contentType(format string) (string, error) {
	types := map[string]string{
		"pdf": "application/pdf", "csv": "text/csv; charset=utf-8", "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	}
	found, ok := types[format]
	if !ok {
		return "", response.Invalid(map[string]string{"format": "Choose pdf, xlsx or csv"})
	}
	return found, nil
}

var errUnknownType = fmt.Errorf("statements: %w", response.ErrNotFound)
