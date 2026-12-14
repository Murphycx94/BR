fn main() {
    println!("cargo:rerun-if-changed=desktop.js");
    println!("cargo:rerun-if-changed=selftest.js");
    println!("cargo:rerun-if-changed=../preview/pilot.xlsx");
    tauri_build::build()
}
