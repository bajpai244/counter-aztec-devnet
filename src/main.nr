use dep::aztec::macros::aztec;

#[aztec]
pub contract Counter {
    use aztec::{
        macros::{functions::{external, initializer}, storage::storage},
        state_vars::PublicMutable,
    };

    #[storage]
    struct Storage<Context> {
        count: PublicMutable<u32, Context>,
    }

    #[initializer]
    #[external("public")]
    fn constructor() {
        self.storage.count.write(0);
    }

    #[external("public")]
    fn get_count() -> pub u32 {
        self.storage.count.read()
    }

    #[external("public")]
    fn increment() {
        let current = self.storage.count.read();
        self.storage.count.write(current + 1);
    }

    #[external("public")]
    fn decrement() {
        let current = self.storage.count.read();
        self.storage.count.write(current - 1);
    }

    #[external("public")]
    fn set_count(new_count: u32) {
        self.storage.count.write(new_count);
    }
}
