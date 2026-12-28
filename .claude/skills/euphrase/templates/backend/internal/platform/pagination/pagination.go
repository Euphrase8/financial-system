// Package pagination reads page, limit and an allowlisted sort.
package pagination

import (
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

const (
	defaultLimit = 20
	maxLimit     = 100
	maxPage      = 10_000
)

type Params struct {
	Page  int
	Limit int
	Order string // safe SQL, built only from the allowlist
}

func (p Params) Offset() int { return (p.Page - 1) * p.Limit }

// Parse maps public sort names to columns. fallback is a public name such as
// "-created_at". The id tie-breaker keeps pages stable.
func Parse(c *gin.Context, columns map[string]string, fallback string) Params {
	return Params{
		Page:  clamp(c.Query("page"), 1, maxPage, 1),
		Limit: clamp(c.Query("limit"), 1, maxLimit, defaultLimit),
		Order: order(c.Query("sort"), columns, fallback),
	}
}

func order(sort string, columns map[string]string, fallback string) string {
	name, descending := strings.CutPrefix(sort, "-")
	column, ok := columns[name]
	if !ok {
		name, descending = strings.CutPrefix(fallback, "-")
		column = columns[name]
	}
	direction := " ASC"
	if descending {
		direction = " DESC"
	}
	return column + direction + ", id" + direction
}

func clamp(raw string, low, high, fallback int) int {
	value, err := strconv.Atoi(raw)
	if err != nil || value < low {
		return fallback
	}
	return min(value, high)
}
