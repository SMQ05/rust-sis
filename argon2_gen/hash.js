const argon2 = require('argon2');

(async () => {
    try {
        const hash = await argon2.hash('Password123!', {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1
        });
        require('fs').writeFileSync('hash.txt', hash);
    } catch (err) {
        console.error(err);
    }
})();
