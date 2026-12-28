package statements

import (
	"mime"
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/response"
)

type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// Register expects a group that already requires a session.
func (h *Handler) Register(group *gin.RouterGroup) {
	group.GET("/statements/:type", h.preview)
	group.GET("/statements/:type/export", h.export)
}

func read(c *gin.Context) Request {
	return Request{Type: c.Param("type"), ID: c.Query("id"), From: c.Query("from"), To: c.Query("to")}
}

func (h *Handler) preview(c *gin.Context) {
	report, err := h.service.Preview(c.Request.Context(), middleware.Caller(c).UserID, read(c))
	response.Reply(c, http.StatusOK, report, err)
}

func (h *Handler) export(c *gin.Context) {
	file, err := h.service.Export(c.Request.Context(), middleware.Caller(c).UserID, read(c), c.Query("format"))
	if err != nil {
		response.Fail(c, err)
		return
	}
	c.Header("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": file.Name}))
	c.Data(http.StatusOK, file.Type, file.Content)
}
