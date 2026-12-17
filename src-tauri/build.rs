fn main() {
    // Single 32-bit DIB with a white arrow on indigo.
    let mut icon = vec![0u8,0,1,0,1,0,32,32,0,0,1,0,32,0,168,16,0,0,22,0,0,0];
    icon.extend([40,0,0,0,32,0,0,0,64,0,0,0,1,0,32,0]);
    icon.resize(62,0);
    for y in 0..32 {
        for x in 0i32..32 {
            let arrow = (6..21).contains(&y) && (13..19).contains(&x)
                || y >= 16 && (x-16).abs()+y <= 26;
            icon.extend(if arrow {[255;4]} else {[220,80,74,255]});
        }
    }
    icon.resize(22+4264,0);
    std::fs::create_dir_all("icons").unwrap();
    if std::fs::read("icons/icon.ico").ok().as_ref()!=Some(&icon) {
        std::fs::write("icons/icon.ico",icon).unwrap();
    }
    tauri_build::build()
}
