#!/bin/bash
# Generate Argon2id password hash for SIS
# Usage: ./generate_hash.sh "your_password"

if [ -z "$1" ]; then
    echo "Usage: $0 'password'"
    exit 1
fi

# Use Node.js to generate Argon2 hash
cd "$(dirname "$0")"
node -e "
const argon2 = require('argon2');
(async () => {
    try {
        const hash = await argon2.hash('$1', {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1
        });
        console.log('Password: $1');
        console.log('Hash:');
        console.log(hash);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
"
