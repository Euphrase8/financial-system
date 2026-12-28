package identity

import (
	"testing"
	"time"
)

// The published examples of RFC 6238, shortened to six digits.
func TestCodeAt(t *testing.T) {
	secret := []byte("12345678901234567890")
	for unix, want := range map[int64]string{59: "287082", 1111111109: "081804", 1234567890: "005924", 20000000000: "353130"} {
		if got := codeAt(secret, unix/codePeriod); got != want {
			t.Errorf("at %d: %s, want %s", unix, got, want)
		}
	}
	now := time.Unix(1234567890, 0)
	if _, ok := matchCode(secret, codeAt(secret, now.Unix()/codePeriod-1), now); !ok {
		t.Error("the code before must still work")
	}
	if _, ok := matchCode(secret, codeAt(secret, now.Unix()/codePeriod-2), now); ok {
		t.Error("an old code must not work")
	}
}

func TestVault(t *testing.T) {
	v, err := newVault(make([]byte, 32))
	if err != nil {
		t.Fatal(err)
	}
	sealed := v.seal([]byte("secret"), "asha")
	if got, err := v.open(sealed, "asha"); err != nil || string(got) != "secret" {
		t.Errorf("%q %v", got, err)
	}
	if _, err := v.open(sealed, "juma"); err == nil {
		t.Error("the secret of one person opened for another")
	}
	other, _ := newVault([]byte("another key that has 32 letters!"))
	if _, err := other.open(sealed, "asha"); err == nil {
		t.Error("another key opened the secret")
	}
}

func TestDeviceName(t *testing.T) {
	for agent, want := range map[string]string{
		"Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36":                  "Chrome on Android",
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile Safari/604.1": "Safari on iPhone",
		"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0":    "Edge on Windows",
		"curl": "A browser on an unknown device",
	} {
		if got := deviceName(agent); got != want {
			t.Errorf("%s: %s, want %s", agent, got, want)
		}
	}
}
