//go:build integration && race

package apptest

// Race is true when the race detector runs. It makes everything many times slower,
// so tests about time only hold without it.
const Race = true
