package planning

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/plan/items", h.list)
	group.POST("/plan/items", h.create)
	group.PATCH("/plan/items/:id", h.update)
	group.POST("/plan/items/:id/skip", h.skip)
	group.DELETE("/plan/items/:id/skip", h.unskip)
	group.GET("/plan/daily", h.daily)
}

func (h *Handler) list(c *gin.Context) {
	var month *time.Time
	if raw := c.Query("month"); raw != "" {
		chosen, ok := request.Month(raw)
		if !ok {
			response.Fail(c, response.Invalid(map[string]string{"month": "Choose a month"}))
			return
		}
		month = &chosen
	}
	items, err := h.service.List(c.Request.Context(), middleware.Caller(c).UserID, month)
	response.Reply(c, http.StatusOK, items, err)
}

func (h *Handler) create(c *gin.Context) {
	var req CreateItemRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	item, created, err := h.service.Create(c.Request.Context(), middleware.Caller(c).UserID, req)
	response.Reply(c, response.Created(created), item, err)
}

func (h *Handler) update(c *gin.Context) {
	var req UpdateItemRequest
	if id, ok := request.PathAndBody(c, &req); ok {
		item, err := h.service.Update(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		response.Reply(c, http.StatusOK, item, err)
	}
}

func (h *Handler) skip(c *gin.Context) {
	var req PeriodRequest
	if id, ok := request.PathAndBody(c, &req); ok {
		item, err := h.service.Skip(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		response.Reply(c, http.StatusOK, item, err)
	}
}

func (h *Handler) unskip(c *gin.Context) {
	var req PeriodRequest
	if id, ok := request.PathAndBody(c, &req); ok {
		item, err := h.service.Unskip(c.Request.Context(), middleware.Caller(c).UserID, id, req)
		response.Reply(c, http.StatusOK, item, err)
	}
}

func (h *Handler) daily(c *gin.Context) {
	daily, err := h.service.Daily(c.Request.Context(), middleware.Caller(c).UserID)
	response.Reply(c, http.StatusOK, daily, err)
}
