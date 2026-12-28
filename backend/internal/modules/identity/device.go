package identity

import "strings"

// Visit says from where a person signs in.
type Visit struct {
	Address  string
	Device   string
	OldToken string // the session this device had before
	PinToken string // the secret of a device with a PIN
}

type mark struct{ in, name string }

// The first match wins, because browsers also carry the names of others.
var (
	browsers = []mark{{"Edg", "Edge"}, {"OPR/", "Opera"}, {"SamsungBrowser", "Samsung Internet"}, {"Firefox", "Firefox"}, {"FxiOS", "Firefox"}, {"CriOS", "Chrome"}, {"Chrome", "Chrome"}, {"Safari", "Safari"}}
	systems  = []mark{{"iPhone", "iPhone"}, {"iPad", "iPad"}, {"Android", "Android"}, {"Windows", "Windows"}, {"Macintosh", "Mac"}, {"CrOS", "Chromebook"}, {"Linux", "Linux"}}
)

// deviceName is what a person recognizes: "Chrome on Android".
func deviceName(agent string) string {
	find := func(marks []mark, unknown string) string {
		for _, one := range marks {
			if strings.Contains(agent, one.in) {
				return one.name
			}
		}
		return unknown
	}
	return find(browsers, "A browser") + " on " + find(systems, "an unknown device")
}
