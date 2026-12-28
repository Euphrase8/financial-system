package config

import (
	"strings"
	"testing"
)

func TestTrustedProxy(t *testing.T) {
	t.Setenv("APP_ENV", "test")
	t.Setenv("DATABASE_URL", "postgres://x")
	t.Setenv("ALLOWED_ORIGIN", "http://localhost")
	t.Setenv("TRUSTED_PROXY", "10.0.0.1, 172.16.0.0/12")
	cfg, err := Load()
	if err != nil || len(cfg.TrustedProxy) != 2 {
		t.Fatalf("got %v, %v", cfg.TrustedProxy, err)
	}
	t.Setenv("TRUSTED_PROXY", "everyone")
	if _, err := Load(); err == nil || !strings.Contains(err.Error(), "TRUSTED_PROXY") {
		t.Fatalf("err = %v", err)
	}
}
