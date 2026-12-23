# Builds the FPGA image from the same file list as the Gowin IDE project. Run it with `make syn`
set root [pwd]
set gprj [open linux_soc.gprj]
set files [regexp -all -inline {path="([^"]+)" type="[^"]+" enable="1"} [read $gprj]]
close $gprj
cd build/gowin
set_device GW1NR-LV9QN88PC6/I5 -device_version C
foreach {_ path} $files { add_file $root/$path }
set_option -top_module top
set_option -verilog_std sysv2017
set_option -include_path $root/src/rv_core
set_option -output_base_name linux_soc
run all
