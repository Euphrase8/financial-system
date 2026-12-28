package dashboard

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/response"
	"financial-system/backend/internal/platform/route"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/dashboard", route.List(h.service.Home))
	group.GET("/dashboard/analytics", h.analytics)
	group.GET("/dashboard/spending", route.List(h.service.Spending))
}

func (h *Handler) analytics(c *gin.Context) {
	data, err := h.service.Analytics(c.Request.Context(), middleware.Caller(c).UserID, c.DefaultQuery("period", "4w"))
	response.Reply(c, http.StatusOK, data, err)
}
