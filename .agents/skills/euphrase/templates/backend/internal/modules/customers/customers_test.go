package customers

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"app/backend/internal/platform/middleware"
	"app/backend/internal/platform/pagination"
)

type fakeStore struct {
	organizationID string
	order          string
	err            error
}

func (f *fakeStore) List(_ context.Context, organizationID, _ string, p pagination.Params) ([]Customer, int64, error) {
	f.organizationID, f.order = organizationID, p.Order
	return nil, 0, f.err
}

func (f *fakeStore) Create(_ context.Context, c *Customer) error {
	f.organizationID = c.OrganizationID
	return f.err
}

type session struct{ permissions map[string]bool }

func (s session) Authenticate(*http.Request) (middleware.Principal, error) {
	return middleware.Principal{UserID: "u1", OrganizationID: "org1", Permissions: s.permissions}, nil
}

func send(auth middleware.Authenticator, store *fakeStore, method, target, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(middleware.CSRF("https://app.example.com"))
	group := router.Group("/", middleware.RequireAuth(auth))
	NewHandler(NewService(store)).Register(group)
	recorder := httptest.NewRecorder()
	request := httptest.NewRequest(method, target, strings.NewReader(body))
	request.Header.Set("X-Requested-With", "app")
	router.ServeHTTP(recorder, request)
	return recorder
}

func TestAccess(t *testing.T) {
	all := session{map[string]bool{PermissionView: true, PermissionCreate: true}}
	valid := `{"name":"Asha","email":"asha@example.com"}`
	tests := []struct {
		name         string
		auth         middleware.Authenticator
		method, body string
		err          error
		want         int
	}{
		{"no session", middleware.DenyAll{}, http.MethodGet, "", nil, http.StatusUnauthorized},
		{"view is not create", session{map[string]bool{PermissionView: true}}, http.MethodPost, valid, nil, http.StatusForbidden},
		{"list", all, http.MethodGet, "", nil, http.StatusOK},
		{"create", all, http.MethodPost, valid, nil, http.StatusCreated},
		{"tenant cannot be supplied", all, http.MethodPost, `{"name":"A","email":"a@b.co","organization_id":"org2"}`, nil, http.StatusBadRequest},
		{"invalid email", all, http.MethodPost, `{"name":"A","email":"nope"}`, nil, http.StatusUnprocessableEntity},
		{"duplicate", all, http.MethodPost, valid, errDuplicateEmail, http.StatusConflict},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeStore{err: tt.err}
			got := send(tt.auth, store, tt.method, "/customers", tt.body)
			if got.Code != tt.want {
				t.Fatalf("status = %d, want %d: %s", got.Code, tt.want, got.Body)
			}
			if store.organizationID != "" && store.organizationID != "org1" {
				t.Fatalf("organization = %q, want the session's", store.organizationID)
			}
		})
	}
}

func TestErrorsAndSortStaySafe(t *testing.T) {
	viewer := session{map[string]bool{PermissionView: true}}

	store := &fakeStore{err: context.DeadlineExceeded}
	got := send(viewer, store, http.MethodGet, "/customers", "")
	if got.Code != http.StatusInternalServerError || strings.Contains(got.Body.String(), "deadline") {
		t.Fatalf("internal error leaked: %d %s", got.Code, got.Body)
	}

	store = &fakeStore{}
	send(viewer, store, http.MethodGet, "/customers?sort=name;drop%20table%20customers", "")
	if store.order != "created_at DESC, id DESC" {
		t.Fatalf("order = %q, want the safe fallback", store.order)
	}
}

func TestCSRFRejectsOtherOrigins(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(middleware.CSRF("https://app.example.com"))
	router.POST("/", func(c *gin.Context) { c.Status(http.StatusNoContent) })
	request := httptest.NewRequest(http.MethodPost, "/", nil)
	request.Header.Set("X-Requested-With", "app")
	request.Header.Set("Origin", "https://evil.example.com")
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)
	if recorder.Code != http.StatusForbidden {
		t.Fatalf("status = %d, want 403", recorder.Code)
	}
}
