package capture

import (
	"regexp"
	"strings"

	"financial-system/backend/internal/modules/ledger"
)

// side is one own account that a message names.
type side struct {
	id   string
	sure bool // by its number, or because the message says that it is the person's own
}

const (
	sideOwn  = iota // the message is about this account
	sideFrom        // money left it
	sideTo          // money reached it
)

const nearNumber = 40 // letters before a number that say what it is

var (
	sideWord  = regexp.MustCompile(`(?i)\b(kutoka kwa|toka kwa|kutoka|toka|from|kwenda kwa|kwenda|kwa|into|to)\b`)
	sideThen  = regexp.MustCompile(`(?i)\b(kutoka kwa|toka kwa|kutoka|toka|from|kwenda kwa|kwenda|kwa|into|to)\s+((?:(?:your|my|own|yako|yangu|the|bank|a/c|acc|account|akaunti|wallet|ya|no|number)\b\.?\s*)*)$`)
	ownWord   = regexp.MustCompile(`(?i)\b(your|my|own|yako|yangu)\b`)
	numberTag = regexp.MustCompile(`(?i)(?:a/c|\bacc(?:ount)?|\bakaunti|\bending|\binayoishia|\bmwisho|\bcard|\bkadi|\bnumber|\bnamba|\bno)\b[^0-9]{0,16}$`)
	sentence  = regexp.MustCompile(`[.\n]\s`)
	cashTaken = regexp.MustCompile(`(?i)\b(withdrawn|withdrawal|umetoa|cash ?out)\b`)
)

func roleOf(word string) int {
	switch strings.ToLower(word)[0] {
	case 'f': // from
		return sideFrom
	case 'i': // into
		return sideTo
	}
	if word = strings.ToLower(word); strings.HasPrefix(word, "kutoka") || strings.HasPrefix(word, "toka") {
		return sideFrom
	}
	return sideTo
}

// findSides names the own accounts that money left and reached. An account is recognised by
// the last digits of its number, then by its provider when the person has only one there,
// then by its name. What the text does not say stays empty.
func findSides(text string, r Reading, accounts []ledger.AccountResponse) (source, target side) {
	var found [3]side
	put := func(role int, one side) {
		if found[role].id == "" {
			found[role] = one
		}
	}
	for _, role := range numbersIn(text, r.Reference, accounts) {
		put(role.at, side{role.id, true})
	}
	for _, one := range namesOf(accounts) {
		for _, at := range placesOf(one.key, one.pattern, text) {
			before := sideThen.FindStringSubmatch(text[max(0, at[0]-nearNumber):at[0]])
			if before == nil {
				put(sideOwn, side{one.id, true})
				continue
			}
			put(roleOf(before[1]), side{one.id, ownWord.MatchString(before[2])})
		}
	}
	first := func(a, b side) side {
		if a.id != "" {
			return a
		}
		return b
	}
	switch r.Direction {
	case "in":
		source, target = found[sideFrom], first(found[sideOwn], found[sideTo])
		if target.id == "" {
			target = byBalance(r, accounts, source.id)
		}
	case "out":
		source, target = first(found[sideOwn], found[sideFrom]), found[sideTo]
		if source.id == "" {
			source = byBalance(r, accounts, target.id)
		}
		if target.id == "" && cashTaken.MatchString(text) {
			target = onlyCash(accounts)
		}
	}
	if source.id == target.id { // one account cannot be both; the message is about it
		if r.Direction == "in" {
			source = side{}
		} else {
			target = side{}
		}
	}
	return source, target
}

type numberAt struct {
	at int
	id string
}

// numbersIn finds account numbers, whole or masked, that end like one own account.
func numbersIn(text, reference string, accounts []ledger.AccountResponse) (found []numberAt) {
	byEnd := map[string]string{}
	for _, one := range accounts {
		if _, twice := byEnd[one.NumberEnd]; twice {
			byEnd[one.NumberEnd] = "" // two accounts end the same, so the digits prove nothing
		} else if one.NumberEnd != "" {
			byEnd[one.NumberEnd] = one.ID
		}
	}
	if len(byEnd) == 0 {
		return nil
	}
	for _, at := range numberToken.FindAllStringSubmatchIndex(text, -1) {
		token := text[at[2]:at[3]]
		id := byEnd[token[len(token)-4:]]
		before := text[max(0, at[2]-nearNumber):at[2]]
		if id == "" || strings.EqualFold(token, reference) || (len(token) < 9 && !strings.ContainsAny(token, "xX*") && !numberTag.MatchString(before)) {
			continue
		}
		if ends := sentence.FindAllStringIndex(before, -1); len(ends) > 0 {
			before = before[ends[len(ends)-1][1]:]
		}
		role := sideOwn
		if words := sideWord.FindAllString(before, -1); len(words) > 0 {
			role = roleOf(words[len(words)-1])
		}
		found = append(found, numberAt{role, id})
	}
	return found
}

// numberToken is digits, maybe with a mask before them. Amounts, dates and codes do not fit.
var numberToken = regexp.MustCompile(`(?:^|[^0-9A-Za-z.,/:\-])([0-9xX*]*[0-9]{4})(?:[^0-9A-Za-z,/:\-]|[,\-:](?:[^0-9]|$)|$)`)

var anySelcom = regexp.MustCompile(`(?i)\bselcom(?:\s+(?:microfinance(?:\s+bank)?|mfb|bank|pesa))?\b|\bsmfb\b`)

type named struct {
	key     string
	id      string
	pattern *regexp.Regexp
}

// namesOf gives the words that mean one account: its provider when no other account has the
// same one, or its own name when the provider is not on the list.
func namesOf(accounts []ledger.AccountResponse) (list []named) {
	count := map[string]int{}
	for _, one := range accounts {
		count[one.Provider]++
	}
	for _, one := range accounts {
		if one.Provider == "other" && len(one.Name) >= 4 {
			list = append(list, named{"other", one.ID, regexp.MustCompile(`(?i)\b` + regexp.QuoteMeta(one.Name) + `\b`)})
		}
		if (one.Provider == "selcom" || one.Provider == "selcom_bank") && count["selcom"]+count["selcom_bank"] == 1 {
			list = append(list, named{one.Provider + " alone", one.ID, anySelcom}) // with one Selcom account, both names mean it
			continue
		}
		for _, provider := range providerNames {
			if provider.key == one.Provider && count[one.Provider] == 1 {
				list = append(list, named{provider.key, one.ID, provider.pattern})
			}
		}
	}
	return list
}

// byBalance recognises the account whose balance the message tells, before or after its amount.
func byBalance(r Reading, accounts []ledger.AccountResponse, except string) (found side) {
	if r.Balance == nil || *r.Balance == 0 {
		return found
	}
	change := r.Amount
	if r.Direction == "out" {
		change = -(r.Amount + r.Fee + r.Levy)
	}
	for _, one := range accounts {
		if one.ID == except || one.Kind == "cash" || (one.Balance+change != *r.Balance && one.Balance != *r.Balance) {
			continue
		}
		if found.id != "" {
			return side{}
		}
		found = side{id: one.ID}
	}
	return found
}

func onlyCash(accounts []ledger.AccountResponse) (found side) {
	for _, one := range accounts {
		if one.Kind != "cash" {
			continue
		}
		if found.id != "" {
			return side{}
		}
		found = side{one.ID, true}
	}
	return found
}
