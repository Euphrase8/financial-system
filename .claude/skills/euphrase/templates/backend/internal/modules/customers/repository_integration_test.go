//go:build integration

package customers

import (
	"context"
	"errors"
	"os"
	"testing"

	"app/backend/internal/platform/database"
	"app/backend/internal/platform/pagination"
)

// Run against a disposable database with the migrations applied:
// TEST_DATABASE_URL=... go test -tags integration ./...
func TestRepositoryIsolatesOrganizations(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Fatal("TEST_DATABASE_URL is required")
	}
	ctx := context.Background()
	db, err := database.Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	tx := db.Begin()
	defer tx.Rollback()

	var organizations []string
	if err := tx.Raw(`INSERT INTO organizations (name) VALUES ('A'), ('B') RETURNING id`).Scan(&organizations).Error; err != nil {
		t.Fatal(err)
	}
	repo := NewRepository(tx)
	first := Customer{OrganizationID: organizations[0], Name: "100% Cotton", Email: "a@example.com"}
	if err := repo.Create(ctx, &first); err != nil {
		t.Fatal(err)
	}
	if first.ID == "" || first.Status != "active" {
		t.Fatalf("database defaults missing: %+v", first)
	}

	params := pagination.Params{Page: 1, Limit: 20, Order: "created_at DESC, id DESC"}
	for _, tt := range []struct {
		organization, search string
		want                 int64
	}{
		{organizations[0], "", 1},
		{organizations[0], "0%", 1},
		{organizations[0], "0%x", 0},
		{organizations[0], "_", 0},
		{organizations[1], "", 0},
	} {
		rows, total, err := repo.List(ctx, tt.organization, tt.search, params)
		if err != nil || total != tt.want || int64(len(rows)) != tt.want {
			t.Fatalf("search %q: rows %d total %d err %v, want %d", tt.search, len(rows), total, err, tt.want)
		}
	}

	same := Customer{OrganizationID: organizations[1], Name: "B", Email: "a@example.com"}
	if err := repo.Create(ctx, &same); err != nil {
		t.Fatalf("email should be unique per organization only: %v", err)
	}
	duplicate := Customer{OrganizationID: organizations[0], Name: "C", Email: "a@example.com"}
	if err := repo.Create(ctx, &duplicate); !errors.Is(err, errDuplicateEmail) {
		t.Fatalf("err = %v, want duplicate", err)
	}
}
