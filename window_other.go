//go:build !windows

package main

import (
	"context"
	"fmt"
)

func showError(error) {}
func window(ctx context.Context, start string) error {
	fmt.Println(start)
	<-ctx.Done()
	return nil
}
