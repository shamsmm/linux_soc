//Copyright (C)2014-2025 GOWIN Semiconductor Corporation.
//All rights reserved.
//File Title: Timing Constraints file
//Tool Version: V1.9.11 
//Created Time: 2025-06-23 22:42:46
create_clock -name tclk -period 100 -waveform {0 50} [get_ports {tclk}]
create_clock -name sysclk -period 37.037 -waveform {0 18.518} [get_ports {sysclk}]
// JTAG and the core only meet in the synchronizers of dtm_jtag.sv
set_clock_groups -asynchronous -group [get_clocks {tclk}] -group [get_clocks {sysclk}]
