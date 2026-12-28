package planning

import (
	"slices"
	"time"

	"financial-system/backend/internal/platform/request"
)

type CreateItemRequest struct {
	ClientID   string `json:"client_id"`
	Kind       string `json:"kind"`
	Title      string `json:"title"`
	Amount     int64  `json:"amount"`
	Schedule   string `json:"schedule"`
	DueDay     *int   `json:"due_day"`   // monthly; 31 is the last day of a short month
	DueOn      string `json:"due_on"`    // once
	StartsOn   string `json:"starts_on"` // monthly; today when empty
	EndsOn     string `json:"ends_on"`
	Confirmed  *bool  `json:"confirmed"` // true when empty
	AccountID  string `json:"account_id"`
	CategoryID string `json:"category_id"`
}

// item checks everything that needs no database.
func (r CreateItemRequest) item(today time.Time) (item, error) {
	fields := request.Fields{}
	fields.ClientID(r.ClientID)
	made := item{ID: r.ClientID, Kind: r.Kind, Schedule: r.Schedule, Amount: r.Amount, Confirmed: r.Confirmed == nil || *r.Confirmed}
	made.Title = fields.Text("title", r.Title, 1, 100)
	fields.Amount("amount", r.Amount)
	if !slices.Contains([]string{"salary", "income", kindBill}, r.Kind) {
		fields.Add("kind", "Choose salary, income or bill")
	} else if r.Kind != "income" && !made.Confirmed {
		fields.Add("confirmed", "Only other income can wait for confirmation")
	}
	if r.AccountID != "" {
		made.AccountID = checkID(fields, "account_id", "Choose an account", r.AccountID)
	}
	made.CategoryID = checkID(fields, "category_id", "Choose a category", r.CategoryID)

	switch r.Schedule {
	case monthly:
		made.DueDay = checkDueDay(fields, r.DueDay)
		made.StartsOn = today
		if r.StartsOn != "" {
			made.StartsOn = checkDay(fields, "starts_on", r.StartsOn)
		}
		if r.EndsOn != "" {
			ends := checkDay(fields, "ends_on", r.EndsOn)
			made.EndsOn = &ends
			if ends.Before(made.StartsOn) {
				fields.Add("ends_on", "This is before the first day")
			}
		}
		if r.DueOn != "" {
			fields.Add("due_on", "A monthly item has a day of the month")
		}
	case once:
		due := checkDay(fields, "due_on", r.DueOn)
		made.DueOn, made.StartsOn = &due, due
		if r.DueDay != nil || r.StartsOn != "" || r.EndsOn != "" {
			fields.Add("schedule", "An item that happens once has only its date")
		}
	default:
		fields.Add("schedule", "Choose monthly or once")
	}
	return made, fields.Err()
}

func checkID(fields request.Fields, name, message, id string) *string {
	if !request.IsID(id) {
		fields.Add(name, message)
	}
	return &id
}

func checkDay(fields request.Fields, name, value string) time.Time {
	day, ok := request.Day(value)
	if !ok {
		fields.Add(name, "Choose a valid day")
	}
	return day
}

func checkDueDay(fields request.Fields, day *int) *int {
	if day == nil || *day < 1 || *day > 31 {
		fields.Add("due_day", "Choose a day from 1 to 31")
	}
	return day
}

// UpdateItemRequest changes only what it names. An empty ends_on or account_id removes it.
type UpdateItemRequest struct {
	Title      *string `json:"title"`
	Amount     *int64  `json:"amount"`
	DueDay     *int    `json:"due_day"`
	DueOn      *string `json:"due_on"`
	EndsOn     *string `json:"ends_on"`
	Confirmed  *bool   `json:"confirmed"`
	AccountID  *string `json:"account_id"`
	CategoryID *string `json:"category_id"`
	Archived   *bool   `json:"archived"`
}

// changes checks the request against the item and returns the columns to write.
func (r UpdateItemRequest) changes(found item, now time.Time) (map[string]any, error) {
	fields, changes := request.Fields{}, map[string]any{}
	if r.Title != nil {
		changes["title"] = fields.Text("title", *r.Title, 1, 100)
	}
	if r.Amount != nil {
		fields.Amount("amount", *r.Amount)
		changes["amount"] = *r.Amount
	}
	if r.DueDay != nil {
		if found.Schedule != monthly {
			fields.Add("due_day", "This item happens once")
		}
		changes["due_day"] = checkDueDay(fields, r.DueDay)
	}
	if r.DueOn != nil {
		if found.Schedule != once {
			fields.Add("due_on", "A monthly item has a day of the month")
		}
		changes["due_on"] = checkDay(fields, "due_on", *r.DueOn)
	}
	if r.EndsOn != nil {
		changes["ends_on"] = nil
		if *r.EndsOn != "" {
			ends := checkDay(fields, "ends_on", *r.EndsOn)
			if found.Schedule != monthly {
				fields.Add("ends_on", "This item happens once")
			} else if ends.Before(found.StartsOn) {
				fields.Add("ends_on", "This is before the first day")
			}
			changes["ends_on"] = ends
		}
	}
	if r.Confirmed != nil {
		if found.Kind != "income" && !*r.Confirmed {
			fields.Add("confirmed", "Only other income can wait for confirmation")
		}
		changes["confirmed"] = *r.Confirmed
	}
	if r.AccountID != nil {
		changes["account_id"] = nil
		if *r.AccountID != "" {
			changes["account_id"] = checkID(fields, "account_id", "Choose an account", *r.AccountID)
		}
	}
	if r.CategoryID != nil {
		changes["category_id"] = checkID(fields, "category_id", "Choose a category", *r.CategoryID)
	}
	if r.Archived != nil && *r.Archived != (found.ArchivedAt != nil) {
		changes["archived_at"] = nil
		if *r.Archived {
			changes["archived_at"] = now
		}
	}
	return changes, fields.Err()
}

// PeriodRequest names one month of an item.
type PeriodRequest struct {
	Period string `json:"period"`
}

func (r PeriodRequest) month() (time.Time, error) {
	fields := request.Fields{}
	month, ok := request.Month(r.Period)
	if !ok {
		fields.Add("period", "Choose a month")
	}
	return month, fields.Err()
}

type ItemResponse struct {
	ID         string      `json:"id"`
	Kind       string      `json:"kind"`
	Title      string      `json:"title"`
	Amount     int64       `json:"amount"`
	Schedule   string      `json:"schedule"`
	DueDay     *int        `json:"due_day"`
	DueOn      *string     `json:"due_on"`
	StartsOn   string      `json:"starts_on"`
	EndsOn     *string     `json:"ends_on"`
	Confirmed  bool        `json:"confirmed"`
	AccountID  *string     `json:"account_id"`
	CategoryID *string     `json:"category_id"`
	ArchivedAt *time.Time  `json:"archived_at"`
	Month      *MonthState `json:"month,omitempty"`
}

// MonthState is how an item stands in the month that was asked for.
type MonthState struct {
	Period        string  `json:"period"`
	DueOn         string  `json:"due_on"`
	Status        string  `json:"status"`
	Expected      int64   `json:"expected"` // as it was planned when the month was settled
	Actual        *int64  `json:"actual"`
	Difference    *int64  `json:"difference"` // actual less expected
	TransactionID *string `json:"transaction_id"`
}

func dayText(day *time.Time) *string {
	if day == nil {
		return nil
	}
	text := day.Format(time.DateOnly)
	return &text
}

func toResponse(i item) ItemResponse {
	return ItemResponse{
		ID: i.ID, Kind: i.Kind, Title: i.Title, Amount: i.Amount, Schedule: i.Schedule, DueDay: i.DueDay, DueOn: dayText(i.DueOn),
		StartsOn: i.StartsOn.Format(time.DateOnly), EndsOn: dayText(i.EndsOn), Confirmed: i.Confirmed,
		AccountID: i.AccountID, CategoryID: i.CategoryID, ArchivedAt: i.ArchivedAt,
	}
}

type DaySpent struct {
	On    string `json:"on"`
	Spent int64  `json:"spent"`
}

type DailyResponse struct {
	Limit      int64      `json:"limit"` // 0 means that none is set
	SpentToday int64      `json:"spent_today"`
	LeftToday  *int64     `json:"left_today"` // below zero when more was spent
	Average    *int64     `json:"average"`    // of the days before today, 60 at most
	RecordDays int        `json:"record_days"`
	Prediction int64      `json:"prediction"` // what the forecast uses for one day
	Days       []DaySpent `json:"days"`       // the last 14, oldest first, today included
}
