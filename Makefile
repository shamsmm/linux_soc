# Tests and builds. Everything they produce stays in build/
# Gowin's command line tool, set the path if it is not in PATH. The free Education edition is enough
GW_SH ?= gw_sh

.PHONY: test syn

test:
	test/run_riscv_tests.sh
	test/run_board_test.sh
	docs/linux_guide/repro/run.sh

syn:
	mkdir -p build/gowin
	$(GW_SH) syn.tcl
