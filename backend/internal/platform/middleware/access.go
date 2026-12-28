package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"financial-system/backend/internal/platform/response"
)

const principalKey = "principal"

// Principal is the verified caller. Identity comes only from here.
type Principal struct {
	UserID      string
	SessionID   string
	Permissions map[string]bool
}

// Authenticator resolves a session. The identity module implements it.
type Authenticator interface {
	Authenticate(r *http.Request) (Principal, error)
}

func RequireAuth(auth Authenticator) gin.HandlerFunc {
	return func(c *gin.Context) {
		principal, err := auth.Authenticate(c.Request)
		if err != nil {
			response.Fail(c, err)
			return
		}
		if principal.UserID == "" {
			response.Fail(c, response.ErrUnauthorized)
			return
		}
		c.Set(principalKey, principal)
		c.Next()
	}
}

// RequirePermission checks the action. Repositories still apply data scope.
func RequirePermission(permission string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !Caller(c).Permissions[permission] {
			response.Fail(c, response.ErrForbidden)
			return
		}
		c.Next()
	}
}

// Caller returns the verified principal, or an empty one with no access.
func Caller(c *gin.Context) Principal {
	value, _ := c.Get(principalKey)
	principal, _ := value.(Principal)
	return principal
}
