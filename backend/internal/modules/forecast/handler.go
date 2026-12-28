package forecast

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/response"
	"financial-system/backend/internal/platform/route"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/forecast", h.forecast)
	group.POST("/forecast/check", route.Send(h.service.Check))
	group.GET("/forecast/checks", route.List(h.service.Saved))
	group.POST("/forecast/checks", route.Create(h.service.Save))
	group.DELETE("/forecast/checks/:id", route.Remove(h.service.Remove))
}

func (h *Handler) forecast(c *gin.Context) {
	days := CheckDays
	if raw := c.Query("days"); raw != "" {
		value, err := strconv.Atoi(raw)
		if err != nil || value < 1 || value > SearchDays {
			response.Fail(c, response.Invalid(map[string]string{"days": "Use 1 to 365 days"}))
			return
		}
		days = value
	}
	view, err := h.service.Forecast(c.Request.Context(), middleware.Caller(c).UserID, days)
	response.Reply(c, http.StatusOK, view, err)
}
