use std::process::Command;

fn main() {
    // Use the same input as server/build.sh. No executable from the archive
    // should be advertised even when its protocol number matches Classic.
    let path = "../src/assets/sim.wasm";
    println!("cargo:rerun-if-changed={path}");
    let digest = Command::new("sha256sum").arg(path).output().expect("sha256sum");
    assert!(digest.status.success(), "cannot hash Classic simulation");
    let text = String::from_utf8(digest.stdout).unwrap();
    let hash = text.split_whitespace().next().unwrap();
    assert!(hash.len() == 64 && hash.bytes().all(|b| b.is_ascii_hexdigit()));
    println!("cargo:rustc-env=SIM_SHA256={hash}");
}
