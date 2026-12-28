package identity

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
)

const (
	pinCookie       = "device"
	securePinCookie = "__Host-device"
)

func pinTokenFrom(r *http.Request) string {
	for _, name := range []string{securePinCookie, pinCookie} {
		if cookie, err := r.Cookie(name); err == nil {
			return cookie.Value
		}
	}
	return ""
}

func (h *Handler) setPinCookie(c *gin.Context, token string, maxAge int) {
	name := pinCookie
	if h.production {
		name = securePinCookie
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name: name, Value: token, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: h.production, SameSite: http.SameSiteStrictMode,
	})
}

func (h *Handler) pins(c *gin.Context) {
	list, err := h.service.Pins(c.Request.Context(), middleware.Caller(c).UserID, pinTokenFrom(c.Request))
	response.Reply(c, http.StatusOK, list, err)
}

func (h *Handler) setPin(c *gin.Context) {
	do(c, func(req PinRequest) error {
		token, err := h.service.SetPin(c.Request.Context(), middleware.Caller(c), visitOf(c), req)
		if err == nil {
			h.setPinCookie(c, token, int(pinLife.Seconds()))
		}
		return err
	})
}

func (h *Handler) openWithPin(c *gin.Context) {
	var req pinOnlyRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	token, err := h.service.OpenWithPin(c.Request.Context(), visitOf(c), req.Pin)
	if err == nil {
		h.setPinCookie(c, pinTokenFrom(c.Request), int(pinLife.Seconds()))
	}
	h.signedIn(c, http.StatusOK, token, err)
}

func (h *Handler) forgetPin(c *gin.Context) {
	if err := h.service.ForgetPin(c.Request.Context(), visitOf(c)); err != nil {
		response.Fail(c, err)
		return
	}
	h.setPinCookie(c, "", -1)
	c.Status(http.StatusNoContent)
}
