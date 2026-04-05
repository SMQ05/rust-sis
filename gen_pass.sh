#!/bin/bash
# Generate Argon2 password hash

if [ -z "$1" ]; then
    echo "Usage: $0 <password>"
    exit 1
fi

# Use argon2 command line tool if available
if command -v argon2 &> /dev/null; then
    echo -n "$1" | argon2 somesalt -t 3 -m 16 -p 4 -l 32
else
    echo "argon2 not installed. Installing..."
    # Try to install argon2
    if command -v apt-get &> /dev/null; then
        sudo apt-get install -y argon2 2>&1 | tail -5
        echo -n "$1" | argon2 somesalt -t 3 -m 16 -p 4 -l 32
    else
        echo "Cannot install argon2 automatically"
        exit 1
    fi
fi
