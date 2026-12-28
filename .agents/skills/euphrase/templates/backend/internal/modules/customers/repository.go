package customers

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"app/backend/internal/platform/pagination"
)

var errDuplicateEmail = errors.New("customer email already exists")

// Repository requires the organization on every call; there is no unscoped read.
type Repository struct{ db *gorm.DB }

func NewRepository(db *gorm.DB) *Repository { return &Repository{db: db} }

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func (r *Repository) List(ctx context.Context, organizationID, search string, p pagination.Params) ([]Customer, int64, error) {
	query := r.db.WithContext(ctx).Model(&Customer{}).Where("organization_id = ?", organizationID)
	if search != "" {
		pattern := "%" + likeEscaper.Replace(search) + "%"
		query = query.Where("(name ILIKE ? OR email ILIKE ?)", pattern, pattern)
	}
	query = query.Session(&gorm.Session{})

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count customers: %w", err)
	}
	var rows []Customer
	if err := query.Order(p.Order).Limit(p.Limit).Offset(p.Offset()).Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list customers: %w", err)
	}
	return rows, total, nil
}

func (r *Repository) Create(ctx context.Context, customer *Customer) error {
	err := r.db.WithContext(ctx).Create(customer).Error
	if errors.Is(err, gorm.ErrDuplicatedKey) {
		return errDuplicateEmail
	}
	if err != nil {
		return fmt.Errorf("create customer: %w", err)
	}
	return nil
}
