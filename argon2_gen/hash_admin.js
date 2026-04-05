const argon2 = require('argon2');

(async () => {
    try {
        const hash = await argon2.hash('Admin@1234', {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1
        });
        console.log(hash);
        require('fs').writeFileSync('hash_admin.txt', hash);
    } catch (err) {
        console.error(err);
    }
})();
