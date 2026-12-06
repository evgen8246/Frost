use std::path::PathBuf;

fn main() {
    let mut attributes = tauri_build::Attributes::new();
    if std::env::var_os("CARGO_CFG_WINDOWS").is_some() {
        let manifest_dir = PathBuf::from(
            std::env::var_os("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR must be set"),
        );
        let variants = [(32513, "icons/icon-light.ico"), (32514, "icons/icon-dark.ico")];
        let mut rc_extra = String::new();
        for (id, rel_path) in variants {
            println!("cargo:rerun-if-changed={rel_path}");
            let escaped = manifest_dir
                .join(rel_path)
                .display()
                .to_string()
                .replace('\\', "/");
            rc_extra.push_str(&format!("{id} ICON \"{escaped}\"\n"));
        }
        attributes = attributes.windows_attributes(
            tauri_build::WindowsAttributes::new().append_rc_content(rc_extra),
        );
    }
    tauri_build::try_build(attributes).expect("failed to run tauri-build");
}
