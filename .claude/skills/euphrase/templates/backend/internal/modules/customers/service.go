package customers

import (
	"context"
	"errors"
	"net/mail"
	"strings"
	"unicode/utf8"

	"app/backend/internal/platform/pagination"
	"app/backend/internal/platform/response"
)

type store interface {
	List(ctx context.Context, organizationID, search string, p pagination.Params) ([]Customer, int64, error)
	Create(ctx context.Context, customer *Customer) error
}

type Service struct{ store store }

func NewService(s store) *Service { return &Service{store: s} }

func (s *Service) List(ctx context.Context, organizationID, search string, p pagination.Params) ([]Response, int64, error) {
	rows, total, err := s.store.List(ctx, organizationID, strings.TrimSpace(search), p)
	if err != nil {
		return nil, 0, err
	}
	result := make([]Response, len(rows))
	for i, row := range rows {
		result[i] = toResponse(row)
	}
	return result, total, nil
}

func (s *Service) Create(ctx context.Context, organizationID string, req CreateRequest) (Response, error) {
	name := strings.TrimSpace(req.Name)
	email := strings.ToLower(strings.TrimSpace(req.Email))

	fields := map[string]string{}
	if name == "" || utf8.RuneCountInString(name) > 200 {
		fields["name"] = "Enter a name of up to 200 characters"
	}
	if address, err := mail.ParseAddress(email); err != nil || address.Address != email || len(email) > 254 {
		fields["email"] = "Enter a valid email"
	}
	if len(fields) > 0 {
		return Response{}, response.Invalid(fields)
	}

	customer := Customer{OrganizationID: organizationID, Name: name, Email: email}
	if err := s.store.Create(ctx, &customer); err != nil {
		if errors.Is(err, errDuplicateEmail) {
			return Response{}, response.Conflict("A customer with this email already exists")
		}
		return Response{}, err
	}
	return toResponse(customer), nil
}
