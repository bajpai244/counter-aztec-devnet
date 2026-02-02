use dep::aztec::macros::aztec;

#[aztec]
pub contract Counter {
    use aztec::{
        macros::{functions::{external, initializer, only_self}, storage::storage},
        state_vars::PublicMutable,
        hash::compute_secret_hash,
    };

    #[storage]
    struct Storage<Context> {
        count: PublicMutable<u32, Context>,
        secret_hash: PublicMutable<Field, Context>,
    }

    #[initializer]
    #[external("public")]
    fn constructor() {
        self.storage.count.write(0);
        // Store hash of secret 42 in public state
        let secret_hash = compute_secret_hash(42);
        self.storage.secret_hash.write(secret_hash);
    }

    #[external("public")]
    fn get_count() -> pub u32 {
        self.storage.count.read()
    }

    #[external("public")]
    fn get_secret_hash() -> pub Field {
        self.storage.secret_hash.read()
    }

    // Private function: User calls this with their secret
    // The secret is processed privately in the user's PXE, never revealed on-chain
    // The expected_hash is passed as an argument (user reads it from public state client-side)
    #[external("private")]
    fn increment_with_secret(secret: Field, expected_hash: Field) {
        // Compute hash of provided secret (done privately in user's PXE)
        let provided_hash = compute_secret_hash(secret);
        
        // Verify the provided secret's hash matches the expected hash
        assert(provided_hash == expected_hash, "Invalid secret");
        
        // If valid, enqueue call to public function to increment
        // This creates a public transaction that increments the counter
        self.enqueue_self._increment_public();
    }

    // Internal public function: Can only be called from this contract
    // This is the ONLY way to update the counter
    #[external("public")]
    #[only_self]
    fn _increment_public() {
        let current = self.storage.count.read();
        self.storage.count.write(current + 1);
    }
}
