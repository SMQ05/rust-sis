use argon2::{password_hash::{SaltString, PasswordHasher}, Argon2};
use argon2::password_hash::rand_core::OsRng;

fn main() {
    let password = std::env::args().nth(1).expect("Usage: gen_hash <password>");
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    
    let password_hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .expect("Failed to hash password");
    
    println!("{}", password_hash.to_string());
}
