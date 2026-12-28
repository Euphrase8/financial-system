//go:build integration

package identity_test

import (
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"financial-system/backend/internal/apptest"
)

type pinRow struct {
	ID, Name string
	Current  bool
}

func withPin(t *testing.T, server *apptest.Server) *apptest.Client {
	t.Helper()
	asha := server.User(t)
	asha.Must(t, 204, "POST", "/me/pin", map[string]any{"password": apptest.Password, "pin": "4826"})
	return asha
}

func TestPinOpensOneDevice(t *testing.T) {
	server := apptest.Start(t)
	asha := server.User(t)
	for _, pin := range []string{"", "123", "12345", "12a4", "1111", "1234", "8765", "7890", "３４８２"} {
		asha.Must(t, 422, "POST", "/me/pin", map[string]any{"password": apptest.Password, "pin": pin})
	}
	asha.Must(t, 422, "POST", "/me/pin", map[string]any{"password": "wrong", "pin": "4826"})
	asha.Must(t, 409, "POST", "/auth/pin", map[string]any{"pin": "4826"})
	asha.Must(t, 204, "POST", "/me/pin", map[string]any{"password": apptest.Password, "pin": "4826"})

	asha.Must(t, 204, "POST", "/auth/sign-out", nil)
	asha.Must(t, 401, "GET", "/me", nil)
	asha.Must(t, 200, "POST", "/auth/pin", map[string]any{"pin": "4826"})
	if got := asha.Must(t, 200, "GET", "/me", nil).Data["email"]; got != asha.Email {
		t.Errorf("opened the account of %v", got)
	}
	// The PIN alone is nothing without the device.
	server.Client().Must(t, 409, "POST", "/auth/pin", map[string]any{"pin": "4826"})

	var stored string
	server.DB.Raw("SELECT row_to_json(p)::text FROM device_pins p JOIN users u ON u.id = p.user_id WHERE u.email = ?", asha.Email).Scan(&stored)
	if stored == "" || strings.Contains(stored, "4826") || strings.Contains(stored, asha.Cookies["device"]) {
		t.Errorf("stored: %s", stored)
	}

	// A new PIN replaces the old one.
	asha.Must(t, 204, "POST", "/me/pin", map[string]any{"password": apptest.Password, "pin": "7302"})
	asha.Must(t, 422, "POST", "/auth/pin", map[string]any{"pin": "4826"})
	asha.Must(t, 200, "POST", "/auth/pin", map[string]any{"pin": "7302"})
	var list []pinRow
	asha.Must(t, 200, "GET", "/me/pins", nil).Into(t, &list)
	if len(list) != 1 || !list[0].Current {
		t.Fatalf("pins %+v", list)
	}

	asha.Must(t, 204, "POST", "/auth/pin/forget", nil)
	asha.Must(t, 409, "POST", "/auth/pin", map[string]any{"pin": "7302"})
}

func TestFiveWrongPins(t *testing.T) {
	server := apptest.Start(t)
	asha := withPin(t, server)
	wrong := map[string]any{"pin": "9999"}
	for range 4 {
		asha.Must(t, 422, "POST", "/auth/pin", wrong)
	}
	asha.Must(t, 200, "POST", "/auth/pin", map[string]any{"pin": "4826"}) // starts the count again
	for range 4 {
		asha.Must(t, 422, "POST", "/auth/pin", wrong)
	}
	asha.Must(t, 409, "POST", "/auth/pin", wrong)
	asha.Must(t, 409, "POST", "/auth/pin", map[string]any{"pin": "4826"})
}

func TestManyPinsAtOnce(t *testing.T) {
	server := apptest.Start(t)
	asha := withPin(t, server)
	secret := asha.Cookies["device"]
	var compared atomic.Int32
	var group sync.WaitGroup
	for range 20 {
		thief := server.Client()
		thief.Cookies["device"] = secret
		group.Go(func() {
			if thief.Do("POST", "/auth/pin", map[string]any{"pin": "9999"}).Status == 422 {
				compared.Add(1)
			}
		})
	}
	group.Wait()
	if compared.Load() > 4 {
		t.Errorf("%d tries were allowed", compared.Load())
	}
	asha.Must(t, 409, "POST", "/auth/pin", map[string]any{"pin": "4826"})
}

func TestWhatEndsAPin(t *testing.T) {
	server := apptest.Start(t)
	asha, juma := server.User(t), server.User(t)
	signIn := map[string]any{"email": asha.Email, "password": apptest.Password}
	pin := map[string]any{"pin": "4826"}
	phone := func() *apptest.Client {
		client := server.Client()
		client.Must(t, 200, "POST", "/auth/sign-in", signIn)
		client.Must(t, 204, "POST", "/me/pin", map[string]any{"password": apptest.Password, "pin": "4826"})
		client.Must(t, 200, "POST", "/auth/pin", pin)
		return client
	}

	// Signed out from another device.
	lost := phone()
	var devices []pinRow
	asha.Must(t, 200, "GET", "/me/devices", nil).Into(t, &devices)
	for _, one := range devices {
		if !one.Current {
			asha.Must(t, 204, "DELETE", "/me/devices/"+one.ID, nil)
		}
	}
	lost.Must(t, 409, "POST", "/auth/pin", pin)

	// Removed from the list, also when that device is signed out.
	lost = phone()
	lost.Must(t, 204, "POST", "/auth/sign-out", nil)
	var pins []pinRow
	asha.Must(t, 200, "GET", "/me/pins", nil).Into(t, &pins)
	if len(pins) != 1 || pins[0].Current {
		t.Fatalf("pins %+v", pins)
	}
	juma.Must(t, 404, "DELETE", "/me/pins/"+pins[0].ID, nil)
	asha.Must(t, 204, "DELETE", "/me/pins/"+pins[0].ID, nil)
	lost.Must(t, 409, "POST", "/auth/pin", pin)

	// A new password ends the PIN of every other device, and keeps this one.
	other, mine := phone(), phone()
	mine.Must(t, 204, "POST", "/me/password", map[string]any{"current": apptest.Password, "new": "another long password"})
	other.Must(t, 409, "POST", "/auth/pin", pin)
	mine.Must(t, 200, "POST", "/auth/pin", pin)
}
