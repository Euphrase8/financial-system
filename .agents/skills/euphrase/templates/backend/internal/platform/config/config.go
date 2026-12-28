// Package config loads and validates settings once at startup.
package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
)

type Config struct {
	Env           string
	Port          int
	DatabaseURL   string
	AllowedOrigin string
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
	return cfg, errors.Join(problems...)
}
