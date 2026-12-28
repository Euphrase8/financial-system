package customers

import (
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"

	"app/backend/internal/platform/middleware"
	"app/backend/internal/platform/pagination"
	"app/backend/internal/platform/response"
)

var sortColumns = map[string]string{"name": "name", "created_at": "created_at"}

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires authentication.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/customers", middleware.RequirePermission(PermissionView), h.list)
	group.POST("/customers", middleware.RequirePermission(PermissionCreate), h.create)
}

func (h *Handler) list(c *gin.Context) {
	params := pagination.Parse(c, sortColumns, "-created_at")
	rows, total, err := h.service.List(c.Request.Context(), middleware.Caller(c).OrganizationID, c.Query("q"), params)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.List(c, rows, total, params.Page, params.Limit)
}

func (h *Handler) create(c *gin.Context) {
	decoder := json.NewDecoder(c.Request.Body)
	decoder.DisallowUnknownFields()
	var req CreateRequest
	if err := decoder.Decode(&req); err != nil {
		response.Fail(c, response.ErrBadRequest)
		return
	}
	customer, err := h.service.Create(c.Request.Context(), middleware.Caller(c).OrganizationID, req)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Data(c, http.StatusCreated, customer)
}
