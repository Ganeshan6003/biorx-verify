#!/usr/bin/env bash
set -e
python --version
pip install --upgrade "pip==24.0" "setuptools==69.5.1" "wheel==0.43.0"
pip install -r requirements.txt --prefer-binary
