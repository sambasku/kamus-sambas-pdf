#![no_std]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

// Huruf, jumlah entri, halaman awal dari indeks PDF edisi ini.
const INDEX: &[(u8, u32, u32)] = include!(env!("INDEX_RS"));

#[link(wasm_import_module = "reader")]
extern "C" {
    fn add_letter(letter: u32, count: u32);
    fn show_page(page: u32);
}

#[no_mangle]
pub extern "C" fn init() -> u32 {
    let mut total = 0;
    for &(letter, count, _) in INDEX {
        unsafe { add_letter(letter.into(), count) };
        total += count;
    }
    total
}

#[no_mangle]
pub extern "C" fn read(letter: u32) {
    let page = INDEX
        .iter()
        .find(|&&(key, _, _)| u32::from(key) == letter)
        .map_or(1, |entry| entry.2);
    unsafe { show_page(page) };
}

// Sampul berdiri sendiri, lalu halaman genap di kiri dan ganjil di kanan.
#[no_mangle]
pub extern "C" fn first_page(page: u32, spread: bool) -> u32 {
    if spread && page > 1 {
        page & !1
    } else {
        page
    }
}

#[no_mangle]
pub extern "C" fn last_page(page: u32, spread: bool, total: u32) -> u32 {
    let first = first_page(page, spread);
    if spread && first > 1 {
        (first + 1).min(total)
    } else {
        first
    }
}
