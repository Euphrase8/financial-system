// Package request reads and checks what clients send.
package request

import (
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/response"
)

// MaxAmount is the largest money value accepted, in minor units.
const MaxAmount int64 = 1_000_000_000_000_000

var uuidPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

// PathAndBody reads the ID of the path and the body together. When that fails it has answered.
func PathAndBody(c *gin.Context, body any) (string, bool) {
	id, err := ID(c)
	if err == nil {
		err = JSON(c, body)
	}
	if err != nil {
		response.Fail(c, err)
		return "", false
	}
	return id, true
}

// JSON reads exactly one object and refuses unknown fields.
func JSON(c *gin.Context, into any) error {
	decoder := json.NewDecoder(c.Request.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(into); err != nil {
		return response.ErrBadRequest
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		return response.ErrBadRequest
	}
	return nil
}

func IsID(value string) bool { return uuidPattern.MatchString(value) }

// ID reads the :id part of the path. Anything that cannot be an ID is not found.
func ID(c *gin.Context) (string, error) {
	id := c.Param("id")
	if !IsID(id) {
		return "", response.ErrNotFound
	}
	return id, nil
}

// Day reads 2026-12-28 as a UTC midnight.
func Day(value string) (time.Time, bool) {
	day, err := time.Parse(time.DateOnly, value)
	return day, err == nil && inRange(day)
}

// Month reads 2026-12 as the first day of that month.
func Month(value string) (time.Time, bool) {
	month, err := time.Parse("2006-01", value)
	return month, err == nil && inRange(month)
}

func inRange(day time.Time) bool { return day.Year() >= 2000 && day.Year() <= 2100 }

// Fields collects one message for each wrong field.
type Fields map[string]string

func (f Fields) Add(name, message string) {
	if _, found := f[name]; !found {
		f[name] = message
	}
}

// Err is nil when every field was right.
func (f Fields) Err() error {
	if len(f) == 0 {
		return nil
	}
	return response.Invalid(f)
}

// Text trims a value and checks its length in characters.
func (f Fields) Text(name, value string, low, high int) string {
	value = strings.TrimSpace(value)
	switch length := utf8.RuneCountInString(value); {
	case strings.ContainsRune(value, 0) || !utf8.ValidString(value):
		f.Add(name, "Remove the special characters")
	case length < low:
		f.Add(name, "Fill this in")
	case length > high:
		f.Add(name, "This is too long")
	}
	return value
}

// Amount checks money that must be more than zero.
func (f Fields) Amount(name string, value int64) {
	if value < 1 {
		f.Add(name, "Enter an amount above zero")
	} else if value > MaxAmount {
		f.Add(name, "This amount is too large")
	}
}

// NotNegative checks money that may be zero, such as a fee.
func (f Fields) NotNegative(name string, value int64) {
	if value < 0 {
		f.Add(name, "This cannot be below zero")
	} else if value > MaxAmount {
		f.Add(name, "This amount is too large")
	}
}

// ClientID checks the ID a device gave to a write.
func (f Fields) ClientID(value string) {
	if !IsID(value) {
		f.Add("client_id", "A valid client_id is required")
	}
}
