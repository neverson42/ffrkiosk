#!/bin/bash

sleep 3

echo "1-4" | sudo tee /sys/bus/usb/drivers/usb/unbind

sleep 1

echo "1-4" | sudo tee /sys/bus/usb/drivers/usb/bind
