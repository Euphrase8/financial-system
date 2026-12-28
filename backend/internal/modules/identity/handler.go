package identity

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/middleware"
	"financial-system/backend/internal/platform/request"
	"financial-system/backend/internal/platform/response"
	"financial-system/backend/internal/platform/route"
)

const (
	cookieName       = "session"
	secureCookieName = "__Host-session" // browsers accept it only with Secure, and only from this host
)

type Handler struct {
	service    *Service
	production bool
}

func NewHandler(service *Service, production bool) *Handler {
	return &Handler{service: service, production: production}
}

// Register expects both groups to check the origin of writes; private also requires a session.
func (h *Handler) Register(public, private *gin.RouterGroup) {
	public.POST("/auth/register", h.register)
	public.POST("/auth/sign-in", h.signIn)
	public.GET("/auth/options", h.options)
	public.POST("/auth/verify", h.verify)
	public.POST("/auth/verify-email", h.verifyEmail)
	public.POST("/auth/forgot-password", h.forgotPassword)
	public.POST("/auth/reset-password", h.resetPassword)
	public.POST("/auth/passkey/start", h.startPasskeySignIn)
	public.POST("/auth/passkey/finish", h.finishPasskeySignIn)
	public.POST("/auth/pin", h.openWithPin)
	public.POST("/auth/pin/forget", h.forgetPin)
	private.POST("/auth/sign-out", h.signOut)
	private.GET("/me", h.me)
	private.PATCH("/me", h.update)
	private.DELETE("/me", h.delete)
	private.POST("/me/password", h.changePassword)
	private.GET("/me/export", h.export)
	private.POST("/me/email/verify", h.askVerification)
	private.GET("/me/devices", h.devices)
	private.DELETE("/me/devices/:id", route.Remove(h.service.SignOutDevice))
	private.GET("/me/passkeys", h.passkeys)
	private.POST("/me/passkeys/start", h.startPasskey)
	private.POST("/me/passkeys/finish", h.finishPasskey)
	private.DELETE("/me/passkeys/:id", route.Remove(h.service.RemovePasskey))
	private.GET("/me/pins", h.pins)
	private.POST("/me/pin", h.setPin)
	private.DELETE("/me/pins/:id", route.Remove(h.service.RemovePin))
	private.POST("/me/two-step", h.startTwoStep)
	private.POST("/me/two-step/confirm", h.confirmTwoStep)
	private.DELETE("/me/two-step", h.stopTwoStep)
}

func tokenFrom(r *http.Request) string {
	for _, name := range []string{secureCookieName, cookieName} {
		if cookie, err := r.Cookie(name); err == nil {
			return cookie.Value
		}
	}
	return ""
}

func (h *Handler) setCookie(c *gin.Context, token string, maxAge int) {
	name := cookieName
	if h.production {
		name = secureCookieName
	}
	http.SetCookie(c.Writer, &http.Cookie{
		Name: name, Value: token, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: h.production, SameSite: http.SameSiteLaxMode,
	})
}

func (h *Handler) signedIn(c *gin.Context, status int, token string, err error) {
	if err != nil {
		response.Fail(c, err)
		return
	}
	h.setCookie(c, token, int(sessionLife.Seconds()))
	response.Data(c, status, gin.H{"status": "signed_in"})
}

func (h *Handler) register(c *gin.Context) {
	var req RegisterRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	token, err := h.service.Register(c.Request.Context(), visitOf(c), req)
	h.signedIn(c, http.StatusCreated, token, err)
}

func (h *Handler) signIn(c *gin.Context) {
	var req SignInRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	result, err := h.service.SignIn(c.Request.Context(), visitOf(c), req)
	if err == nil && result.Challenge != "" {
		response.Data(c, http.StatusOK, gin.H{"status": "code_required", "challenge": result.Challenge})
		return
	}
	h.signedIn(c, http.StatusOK, result.Token, err)
}

func (h *Handler) signOut(c *gin.Context) {
	if err := h.service.SignOut(c.Request.Context(), middleware.Caller(c)); err != nil {
		response.Fail(c, err)
		return
	}
	h.setCookie(c, "", -1)
	c.Status(http.StatusNoContent)
}

// me also renews the cookie. The app calls it whenever it opens, so a person who
// uses the app stays signed in.
func (h *Handler) me(c *gin.Context) {
	user, err := h.service.Me(c.Request.Context(), middleware.Caller(c).UserID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	h.setCookie(c, tokenFrom(c.Request), int(sessionLife.Seconds()))
	response.Data(c, http.StatusOK, toResponse(user))
}

func (h *Handler) update(c *gin.Context) {
	var req UpdateRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	user, err := h.service.Update(c.Request.Context(), middleware.Caller(c).UserID, req)
	if err != nil {
		response.Fail(c, err)
		return
	}
	response.Data(c, http.StatusOK, toResponse(user))
}

func (h *Handler) changePassword(c *gin.Context) {
	var req PasswordRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	if err := h.service.ChangePassword(c.Request.Context(), middleware.Caller(c), req); err != nil {
		response.Fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) export(c *gin.Context) {
	file, err := h.service.Export(c.Request.Context(), middleware.Caller(c).UserID)
	if err != nil {
		response.Fail(c, err)
		return
	}
	c.Header("Content-Disposition", `attachment; filename="my-finance.json"`)
	c.IndentedJSON(http.StatusOK, file)
}

func (h *Handler) delete(c *gin.Context) {
	var req DeleteRequest
	if err := request.JSON(c, &req); err != nil {
		response.Fail(c, err)
		return
	}
	if err := h.service.Delete(c.Request.Context(), middleware.Caller(c).UserID, req.Password); err != nil {
		response.Fail(c, err)
		return
	}
	h.setCookie(c, "", -1)
	c.Status(http.StatusNoContent)
}
