package wealth

import (
	"slices"
	"testing"
)

func TestDistribute(t *testing.T) {
	take := func(mode string, value int64) Step { return Step{Mode: mode, Value: value} }
	for name, test := range map[string]struct {
		amount int64
		steps  []Step
		want   []int64
	}{
		"everything fits":        {200_000_000, []Step{take(fixed, 20_000_000), take(fixed, 30_000_000)}, []int64{20_000_000, 30_000_000}},
		"later gets what's left": {25_000_000, []Step{take(fixed, 20_000_000), take(fixed, 30_000_000), take(fixed, 1)}, []int64{20_000_000, 5_000_000, 0}},
		"percent of the whole":   {200_000_000, []Step{take(percent, 1000), take(percent, 1000)}, []int64{20_000_000, 20_000_000}},
		"whole shillings":        {33_333, []Step{take(percent, 1050)}, []int64{3_400}},
		"largest amount":         {1_000_000_000_000_000, []Step{take(percent, 10_000), take(fixed, 100)}, []int64{1_000_000_000_000_000, 0}},
		"no rule":                {100, nil, []int64{}},
	} {
		if got := distribute(test.amount, test.steps); !slices.Equal(got, test.want) {
			t.Errorf("%s: got %v, want %v", name, got, test.want)
		}
	}
}

func TestShillings(t *testing.T) {
	for minor, want := range map[int64]string{0: "0", 100: "1", 99_900: "999", 100_000: "1,000", 123_456_789: "1,234,567.89", 5: "0.05", -150_000_000: "-1,500,000"} {
		if got := shillings(minor); got != want {
			t.Errorf("%d: got %s, want %s", minor, got, want)
		}
	}
}
