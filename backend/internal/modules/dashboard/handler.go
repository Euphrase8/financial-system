package dashboard

import (
	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/route"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/dashboard", route.List(h.service.Home))
}
