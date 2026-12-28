// Package config loads and validates settings once at startup.
package config

import (
	"errors"
	"fmt"
	"net/netip"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Env           string
	Port          int
	DatabaseURL   string
	AllowedOrigin string
	TrustedProxy  []string // addresses or ranges that may name the real client
}

func (c Config) Production() bool { return c.Env == "production" }

// Load reports every problem at once and names variables, never their values.
func Load() (Config, error) {
	var problems []error
	required := func(name string) string {
		value := os.Getenv(name)
		if value == "" {
			problems = append(problems, fmt.Errorf("%s is required", name))
		}
		return value
	}

	cfg := Config{
		Env:           required("APP_ENV"),
		DatabaseURL:   required("DATABASE_URL"),
		AllowedOrigin: required("ALLOWED_ORIGIN"),
		Port:          8080,
	}
	if raw := os.Getenv("PORT"); raw != "" {
		port, err := strconv.Atoi(raw)
		if err != nil || port < 1 || port > 65535 {
			problems = append(problems, errors.New("PORT must be between 1 and 65535"))
		}
		cfg.Port = port
	}
	for proxy := range strings.SplitSeq(os.Getenv("TRUSTED_PROXY"), ",") {
		if proxy = strings.TrimSpace(proxy); proxy == "" {
			continue
		}
		_, addressErr := netip.ParseAddr(proxy)
		_, rangeErr := netip.ParsePrefix(proxy)
		if addressErr != nil && rangeErr != nil {
			problems = append(problems, errors.New("TRUSTED_PROXY must hold addresses or ranges separated by commas"))
			break
		}
		cfg.TrustedProxy = append(cfg.TrustedProxy, proxy)
	}
	return cfg, errors.Join(problems...)
}
