package capture

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"financial-system/backend/internal/modules/identity"
	"financial-system/backend/internal/modules/ledger"
)

// MessageResponse is one message in the review list, and what it seems to be.
type MessageResponse struct {
	ID          string                      `json:"id"`
	Body        string                      `json:"body"`
	CreatedAt   time.Time                   `json:"created_at"`
	Reading     Reading                     `json:"reading"`
	Kind        string                      `json:"kind"`
	AccountID   string                      `json:"account_id"`    // empty when it is not clear
	ToAccountID string                      `json:"to_account_id"` // only between own accounts
	CategoryID  string                      `json:"category_id"`   // what this payee had last
	Transaction *ledger.TransactionResponse `json:"transaction"`   // for recorded, same and transfer
	Other       *MessageResponse            `json:"other"`         // the message of the other account
	Ready       bool                        `json:"ready"`         // may be saved without a question

	own  string // the account the message is about
	sure bool   // that the other side is the person's own
}

func (m *MessageResponse) candidate() candidate {
	c := candidate{accountID: m.own, in: m.Reading.Direction == "in", amount: m.Reading.Amount, reference: m.Reading.Reference}
	if m.Reading.OccurredAt != nil {
		c.on = *m.Reading.OccurredAt
	}
	return c
}

// review reads every waiting message again, so a new account or entry changes the proposals.
func (s *Service) review(ctx context.Context, tx *gorm.DB) ([]MessageResponse, error) {
	tx = tx.WithContext(ctx)
	var rows []message
	if err := tx.Raw("SELECT id, body, status, created_at FROM raw_messages WHERE status = 'needs_review' ORDER BY created_at, id LIMIT ?", maxMessages).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("list messages: %w", err)
	}
	if len(rows) == 0 {
		return []MessageResponse{}, nil
	}
	settings, err := identity.LoadSettings(ctx, tx)
	if err != nil {
		return nil, err
	}
	location, err := settings.Location()
	if err != nil {
		return nil, fmt.Errorf("load time zone: %w", err)
	}
	all, err := s.ledger.Accounts(ctx, tx, nil)
	if err != nil {
		return nil, err
	}
	habits, err := s.ledger.Habits(ctx, tx)
	if err != nil {
		return nil, err
	}
	accounts := []ledger.AccountResponse{}
	for _, one := range all {
		if one.ArchivedAt == nil {
			accounts = append(accounts, one)
		}
	}

	list, routes := make([]MessageResponse, len(rows)), make([][2]side, len(rows))
	var references []string
	var first, last time.Time
	for i, row := range rows {
		reading := read(row.Body, location, s.now())
		list[i] = MessageResponse{ID: row.ID, Body: row.Body, CreatedAt: row.CreatedAt, Reading: reading}
		source, target := findSides(row.Body, reading, accounts)
		routes[i] = [2]side{source, target}
		list[i].own, list[i].sure = source.id, target.sure
		if reading.Direction == "in" {
			list[i].own, list[i].sure = target.id, source.sure
		}
		list[i].AccountID = list[i].own
		direction := map[string]string{"in": "in", "out": "out"}[reading.Direction]
		list[i].CategoryID = habits[ledger.Habit{Payee: strings.ToLower(reading.Party), Direction: direction}]
		if reading.Reference != "" {
			references = append(references, reading.Reference)
		}
		if at := reading.OccurredAt; at != nil {
			if first.IsZero() || at.Before(first) {
				first = *at
			}
			if at.After(last) {
				last = *at
			}
		}
	}
	existing, err := s.loadKnown(ctx, tx, accounts, references, first, last, location)
	if err != nil {
		return nil, err
	}
	for i := range list {
		one := &list[i]
		if !one.Reading.complete() {
			one.Kind = isUnclear
			continue
		}
		var id string
		if one.Kind, id = existing.find(one.candidate(), location); id != "" {
			entry, err := s.ledger.Find(ctx, tx, id)
			if err != nil {
				return nil, err
			}
			one.Transaction = &entry
		}
		one.route(routes[i][0].id, routes[i][1].id)
	}
	return pair(list, location), nil
}

// route names both accounts when money stayed with the person.
func (m *MessageResponse) route(source, target string) {
	entry := m.Transaction
	switch {
	case m.Kind == isNew && source != "" && target != "":
		m.AccountID, m.ToAccountID = source, target
	case m.Kind == isSame && entry.Type == "transfer" && m.Reading.Direction == "out" && entry.Fee == 0 && m.Reading.Fee+m.Reading.Levy > 0:
		// The half that arrived came first. Only this one knows the fee.
		m.Kind, m.AccountID, m.ToAccountID = isTransfer, entry.Account.ID, entry.ToAccount.ID
	case m.Kind == isTransfer:
		m.AccountID, m.ToAccountID = "", m.own
		if entry.Account != nil {
			m.AccountID = entry.Account.ID
		}
		if m.Reading.Direction == "out" {
			m.AccountID, m.ToAccountID = m.ToAccountID, m.AccountID
		}
	default:
		return
	}
	m.CategoryID = ""
}

// pair joins two new messages about one transfer between own accounts, and decides what is ready.
func pair(list []MessageResponse, location *time.Location) []MessageResponse {
	taken := map[int]bool{}
	for i := range list {
		out := &list[i]
		if out.Kind != isNew || out.Reading.Direction != "out" || out.own == "" || out.Reading.OccurredAt == nil {
			continue
		}
		for j := range list {
			in := list[j]
			if taken[j] || in.Kind != isNew || in.Reading.Direction != "in" || in.own == "" || in.own == out.own ||
				(out.ToAccountID != "" && out.ToAccountID != in.own) || (in.ToAccountID != "" && in.AccountID != out.own) ||
				in.Reading.OccurredAt == nil || in.Reading.Amount != out.Reading.Amount || daysBetween(*in.Reading.OccurredAt, *out.Reading.OccurredAt, location) > otherWithin {
				continue
			}
			taken[j] = true
			out.Other, out.ToAccountID, out.CategoryID = &in, in.own, ""
			break
		}
	}
	shown := make([]MessageResponse, 0, len(list))
	for i, one := range list {
		if taken[i] {
			continue
		}
		one.Ready = one.Kind == isNew && one.AccountID != "" && one.Reading.OccurredAt != nil && (one.CategoryID != "" || one.Other != nil || (one.ToAccountID != "" && one.sure))
		shown = append(shown, one)
	}
	return shown
}
