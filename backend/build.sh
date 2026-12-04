#!/usr/bin/env bash
set -e
echo "Python version:"
python --version
echo "Upgrading pip..."
pip install --upgrade pip setuptools wheel
echo "Installing requirements..."
pip install -r requirements.txt --prefer-binary
echo "Build complete."
