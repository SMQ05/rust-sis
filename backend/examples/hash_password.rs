use argon2::{password_hash::{SaltString, PasswordHasher}, Argon2};
use argon2::password_hash::rand_core::OsRng;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 2 {
        eprintln!("Usage: hash_password <password>");
        std::process::exit(1);
    }
    
    let password = &args[1];
    let salt = SaltString::generate(&mut OsRng);
    let argon2 = Argon2::default();
    
    let password_hash = argon2
        .hash_password(password.as_bytes(), &salt)
        .expect("Failed to hash password");
    
    println!("{}", password_hash.to_string());
}
