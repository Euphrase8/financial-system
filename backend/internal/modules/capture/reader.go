// Package capture owns SMS reading, statement import and receipts.
package capture

import (
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"financial-system/backend/internal/platform/request"
)

// Reading is what a message says. Empty fields were not found, never guessed.
//
// The general reader below looks for labels, not for the layout of one provider. A reader
// for one provider needs real messages first: docs/modules/08-sms.md.
type Reading struct {
	Provider   string     `json:"provider"`  // as in accounts, or empty
	Direction  string     `json:"direction"` // in, out or empty
	Amount     int64      `json:"amount"`
	Fee        int64      `json:"fee"`
	Levy       int64      `json:"levy"`
	Balance    *int64     `json:"balance"`
	Reference  string     `json:"reference"`
	OccurredAt *time.Time `json:"occurred_at"`
	HasTime    bool       `json:"has_time"`
	Party      string     `json:"other_party"`
}

// complete is true when it says how much moved, and which way.
func (r Reading) complete() bool { return r.Amount > 0 && r.Direction != "" }

var (
	moneyPattern = regexp.MustCompile(`(?i)(?:\b(?:tzs|tshs?|shs?)\b?\.?\s?([0-9][0-9,]*(?:\.[0-9]{1,2})?))|(?:\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s?(?:tzs|tshs?|/=|/-))`)

	feeWords     = regexp.MustCompile(`(?i)\b(ada|makato|gharama|fees?|charges?|charged)\b`)
	levyWords    = regexp.MustCompile(`(?i)\b(tozo|levy|kodi|vat|tax)\b`)
	balanceWords = regexp.MustCompile(`(?i)\b(salio|balance|bal)\b`)

	inWords  = regexp.MustCompile(`(?i)\b(received|umepokea|credited|deposited|deposit|imeingizwa|umewekewa|imewekwa)\b`)
	outWords = regexp.MustCompile(`(?i)\b(sent|umetuma|paid|umelipa|umelipia|debited|withdrawn|withdraw|withdrawal|umetoa|imetolewa|transferred|umehamisha|purchased?|bought|umenunua|payment)\b`)

	labelledReference = regexp.MustCompile(`(?i)\b(?:ref(?:erence)?|txn|trans(?:action)?|receipt|kumbukumbu|muamala|risiti)\b\.?\s*(?:(?:no|id|number|namba|na|ya)\b\.?\s*)*[:#.\-]?\s*([A-Z0-9][A-Z0-9.\-]{4,38}[A-Z0-9])\b`)
	bareToken         = regexp.MustCompile(`\b[A-Z0-9]{8,20}\b`)

	numericDate = regexp.MustCompile(`\b([0-9]{1,2})[/.\-]([0-9]{1,2})[/.\-]([0-9]{4}|[0-9]{2})\b`)
	isoDate     = regexp.MustCompile(`\b(20[0-9]{2})-([0-9]{2})-([0-9]{2})(?:T|\b)`)
	namedDate   = regexp.MustCompile(`(?i)\b([0-9]{1,2})[ \-/]([a-z]{3})[a-z]*[ \-/,]+(20[0-9]{2})\b`)
	clockTime   = regexp.MustCompile(`(?i)\b([01]?[0-9]|2[0-3]):([0-5][0-9])(?::([0-5][0-9]))?(?:\s?(am|pm))?\b`)

	partyStart = regexp.MustCompile(`(?i)\b(from|kutoka kwa|kutoka|toka kwa|to|kwenda kwa|kwenda|kwa|at)\s+`)
	partyStop  = regexp.MustCompile(`(?i)(\s+(?:on|tarehe|at|saa|ref|reference|txn|new|your|salio|balance|bal|fee|ada|makato|tozo|kwa|kumbukumbu|via|for|has|was|umetuma|umepokea|tsh|tzs)\b|[,;:(\n]|\.\s|\.$|\s-\s|\s[0-9]{1,2}[/\-][0-9]{1,2}[/\-])`)
	notParty   = regexp.MustCompile(`(?i)^(your|yako|account|akaunti|tzs|tshs?|a/c|acc|[0-9.,*xX/\- ]+$)`)

	blankLine = regexp.MustCompile(`\n[ \t]*\n`)
	spaces    = regexp.MustCompile(`\s+`)
)

var months = map[string]time.Month{
	"jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6, "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
	"mac": 3, "mei": 5, "ago": 8, "okt": 10, "des": 12,
}

var providerNames = []struct {
	key     string
	pattern *regexp.Regexp
}{
	{"mpesa", regexp.MustCompile(`(?i)\bm-?pesa\b`)}, {"airtel", regexp.MustCompile(`(?i)\bairtel\b`)}, {"selcom", regexp.MustCompile(`(?i)\bselcom\b`)},
	{"selcom_bank", regexp.MustCompile(`(?i)\bselcom\s+(?:microfinance|mfb|bank)\b|\bsmfb\b`)},
	{"crdb", regexp.MustCompile(`(?i)\b(crdb|simbanking)\b`)}, {"nmb", regexp.MustCompile(`(?i)\bnmb\b`)}, {"dtb", regexp.MustCompile(`(?i)\b(dtb|diamond trust)\b`)},
}

// beforeProvider marks a name that is the other side: "sent to CRDB".
var beforeProvider = regexp.MustCompile(`(?i)\b(from|to|kwa|kutoka|kwenda|toka)\s+$`)

// parseMoney reads "1,250,000.50" as minor units. Zero means that it is not an amount.
func parseMoney(text string) (int64, bool) {
	whole, part, _ := strings.Cut(strings.ReplaceAll(text, ",", ""), ".")
	shillings, err := strconv.ParseInt(whole, 10, 64)
	if err != nil || shillings > request.MaxAmount/100 {
		return 0, false
	}
	cents := int64(0)
	if part != "" {
		if cents, err = strconv.ParseInt((part + "0")[:2], 10, 64); err != nil {
			return 0, false
		}
	}
	return shillings*100 + cents, true
}

// read finds amounts by the words before them. It never fails; it leaves things empty.
func read(text string, location *time.Location, now time.Time) (r Reading) {
	previous := 0
	for _, at := range moneyPattern.FindAllStringSubmatchIndex(text, -1) {
		digits := at[2:4]
		if digits[0] < 0 {
			digits = at[4:6]
		}
		label := text[previous:at[0]]
		previous = at[1]
		value, ok := parseMoney(text[digits[0]:digits[1]])
		if !ok {
			continue
		}
		// The last label before the amount names it.
		levy, fee, balance := lastIndex(levyWords, label), lastIndex(feeWords, label), lastIndex(balanceWords, label)
		switch max(levy, fee, balance) {
		case -1:
			if r.Amount == 0 {
				r.Amount = value
			}
		case balance:
			if r.Balance == nil {
				r.Balance = &value
			}
		case levy:
			r.Levy += value
		default:
			if r.Fee == 0 {
				r.Fee = value
			}
		}
	}
	in, out := inWords.FindStringIndex(text), outWords.FindStringIndex(text)
	switch {
	case in != nil && (out == nil || in[0] < out[0]):
		r.Direction = "in"
	case out != nil:
		r.Direction = "out"
	}
	r.Reference = readReference(text)
	r.OccurredAt, r.HasTime = readMoment(text, location, now)
	r.Party = readParty(text, r.Direction)
	r.Provider = readProvider(text)
	return r
}

func lastIndex(words *regexp.Regexp, text string) int {
	found := words.FindAllStringIndex(text, -1)
	if len(found) == 0 {
		return -1
	}
	return found[len(found)-1][0]
}

func mixed(token string) bool {
	return strings.ContainsAny(token, "0123456789") && strings.ContainsAny(token, "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
}

func readReference(text string) string {
	for _, match := range labelledReference.FindAllStringSubmatch(text, -1) {
		if strings.ContainsAny(match[1], "0123456789") {
			return strings.ToUpper(match[1])
		}
	}
	for _, token := range bareToken.FindAllString(text, -1) {
		if mixed(token) {
			return token
		}
	}
	return ""
}

func readMoment(text string, location *time.Location, now time.Time) (*time.Time, bool) {
	number := func(text string) int { value, _ := strconv.Atoi(text); return value }
	year, month, day := 0, 0, 0
	if match := isoDate.FindStringSubmatch(text); match != nil {
		year, month, day = number(match[1]), number(match[2]), number(match[3])
	} else if match := numericDate.FindStringSubmatch(text); match != nil {
		day, month, year = number(match[1]), number(match[2]), number(match[3])
		if year < 100 {
			year += 2000
		}
	} else if match := namedDate.FindStringSubmatch(text); match != nil {
		day, month, year = number(match[1]), int(months[strings.ToLower(match[2])]), number(match[3])
	}
	if year == 0 || month < 1 || month > 12 {
		return nil, false
	}
	hour, minute, second, timed := 12, 0, 0, false
	if match := clockTime.FindStringSubmatch(text); match != nil {
		hour, minute, second, timed = number(match[1]), number(match[2]), number(match[3]), true
		switch half := strings.ToLower(match[4]); {
		case half == "pm" && hour < 12:
			hour += 12
		case half == "am" && hour == 12:
			hour = 0
		}
	}
	moment := time.Date(year, time.Month(month), day, hour, minute, second, 0, location)
	if moment.Day() != day || year < 2000 || moment.After(now.Add(24*time.Hour)) {
		return nil, false // no such day, or not yet
	}
	return &moment, timed
}

func readParty(text, direction string) string {
	wanted := map[string][]string{"in": {"from", "kutoka kwa", "kutoka", "toka kwa"}, "out": {"to", "kwenda kwa", "kwenda", "kwa", "at"}}[direction]
	for _, at := range partyStart.FindAllStringSubmatchIndex(text, -1) {
		if !slices.Contains(wanted, strings.ToLower(text[at[2]:at[3]])) {
			continue
		}
		party := text[at[1]:]
		if stop := partyStop.FindStringIndex(party); stop != nil {
			party = party[:stop[0]]
		}
		party = strings.Trim(spaces.ReplaceAllString(party, " "), " .-")
		if party == "" || notParty.MatchString(party) {
			continue
		}
		if letters := []rune(party); len(letters) > 60 {
			party = string(letters[:60])
		}
		return party
	}
	return ""
}

var bankAfter = regexp.MustCompile(`(?i)^\s+(?:microfinance|mfb|bank)\b`)

// placesOf finds a provider in a text. The wallet Selcom is not meant by "Selcom Microfinance Bank".
func placesOf(key string, pattern *regexp.Regexp, text string) (places [][]int) {
	for _, at := range pattern.FindAllStringIndex(text, -1) {
		if key != "selcom" || !bankAfter.MatchString(text[at[1]:]) {
			places = append(places, at)
		}
	}
	return places
}

// readProvider names the sender only when one provider alone is meant.
func readProvider(text string) string {
	found := ""
	for _, one := range providerNames {
		for _, at := range placesOf(one.key, one.pattern, text) {
			if beforeProvider.MatchString(text[max(0, at[0]-12):at[0]]) {
				continue
			}
			if found != "" && found != one.key {
				return ""
			}
			found = one.key
		}
	}
	return found
}

// split separates several pasted messages: by empty lines, or by lines when each line is
// a whole message.
func split(text string) (messages []string) {
	text = strings.ReplaceAll(strings.ReplaceAll(text, "\r\n", "\n"), "\r", "\n")
	for _, block := range blankLine.Split(text, -1) {
		block = strings.TrimSpace(block)
		if block == "" {
			continue
		}
		lines := strings.Split(block, "\n")
		whole := func(line string) bool {
			line = strings.TrimSpace(line)
			return line == "" || (moneyPattern.MatchString(line) && (inWords.MatchString(line) || outWords.MatchString(line)))
		}
		if len(lines) == 1 || slices.ContainsFunc(lines, func(line string) bool { return !whole(line) }) {
			messages = append(messages, block)
			continue
		}
		for _, line := range lines {
			if line = strings.TrimSpace(line); line != "" {
				messages = append(messages, line)
			}
		}
	}
	return messages
}

var (
	secretWords = `(?:otp|one[- ]?time|pin|passcode|password|nywila|neno la siri|namba ya siri|nambari ya siri|msimbo|cvv|code is|(?:your|login|confirmation|verification|activation|security|secret)(?: [a-z\-]+){0,2} code)`
	secretFirst = regexp.MustCompile(`(?i)\b` + secretWords + `\b[^0-9.\n]{0,40}\b[0-9]{3,8}\b`)
	secretLast  = regexp.MustCompile(`(?i)\b[0-9]{3,8}\b[^0-9.\n]{0,25}\b` + secretWords + `\b`)
	secretOnly  = regexp.MustCompile(`(?i)\b` + secretWords + `\b`)
)

// secret is true for a message that may hold a code or a PIN. Such a text is never stored.
// "Never share your PIN" inside a payment message is only a warning.
func secret(text string) bool {
	bare := moneyPattern.ReplaceAllString(text, ".")
	if secretFirst.MatchString(bare) || secretLast.MatchString(bare) {
		return true
	}
	return secretOnly.MatchString(text) && !read(text, time.UTC, time.Now()).complete()
}
