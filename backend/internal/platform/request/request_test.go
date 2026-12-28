package request

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestJSONIsStrict(t *testing.T) {
	for body, valid := range map[string]bool{
		`{"name":"A"}`:            true,
		`{"name":"A"} `:           true,
		`{"name":"A","x":1}`:      false,
		`{"name":"A"}{"name":""}`: false,
		`{"name":1}`:              false,
		``:                        false,
	} {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Request = httptest.NewRequest("POST", "/", strings.NewReader(body))
		var into struct {
			Name string `json:"name"`
		}
		if err := JSON(c, &into); (err == nil) != valid {
			t.Errorf("%q: err = %v, want valid %v", body, err, valid)
		}
	}
}

func TestDaysAndMonths(t *testing.T) {
	for value, valid := range map[string]bool{"2026-12-28": true, "2027-02-29": false, "2026-1-1": false, "1999-12-31": false, "": false} {
		if _, ok := Day(value); ok != valid {
			t.Errorf("day %q: %v, want %v", value, ok, valid)
		}
	}
	for value, valid := range map[string]bool{"2026-12": true, "2026-13": false, "2026-12-01": false} {
		if _, ok := Month(value); ok != valid {
			t.Errorf("month %q: %v, want %v", value, ok, valid)
		}
	}
}

func TestFields(t *testing.T) {
	fields := Fields{}
	fields.Amount("ok", 1)
	fields.Amount("max", MaxAmount)
	fields.NotNegative("fee", 0)
	fields.ClientID("b1f70000-0000-4000-8000-000000000000")
	if got := fields.Text("name", "  Asha ", 1, 4); got != "Asha" || fields.Err() != nil {
		t.Fatalf("valid values refused: %q %v", got, fields)
	}
	fields.Amount("zero", 0)
	fields.Amount("large", MaxAmount+1)
	fields.NotNegative("below", -1)
	fields.Text("empty", "  ", 1, 5)
	fields.Text("long", "abcdef", 1, 5)
	fields.Text("null", "a\x00", 1, 5)
	fields.ClientID("x")
	if len(fields) != 7 || fields.Err() == nil {
		t.Fatalf("got %v", fields)
	}
}
