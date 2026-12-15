//! Only these original Salvo Script programs can enter a Classic guest room.
//! The network selects a literal ID. Neither a path nor source comes from JSON.
use std::{
    env, fs, io,
    os::unix::fs::DirBuilderExt,
    path::{Path, PathBuf},
};

macro_rules! presets {
    ($($id:literal),+) => {
        &[$(($id, include_str!(concat!("../../versions/salvo-v52/server/scripts/", $id, ".svs")))),+]
    };
}

const PRESETS: &[(&str, &str)] = presets!(
    "vampire",
    "headhunter",
    "gun-rush",
    "bounty",
    "juggernaut",
    "hill",
    "supply",
    "career",
    "fortress",
    "overtime"
);

pub fn source(id: &str) -> Option<&'static str> {
    PRESETS.iter().find(|(name, _)| *name == id).map(|(_, src)| *src)
}

// The archived launcher stages a file in temp_dir() for --check-script and
// --script. Give it a private directory before Tokio starts. The native host
// reads the script once before listening, so release the file at readiness.
pub struct Scratch(PathBuf);

impl Scratch {
    pub fn create() -> io::Result<Self> {
        let path = env::temp_dir().join(format!(
            "salvo-presets-{}-{}",
            std::process::id(),
            crate::util::match_code()
        ));
        fs::DirBuilder::new().mode(0o700).create(&path)?;
        env::set_var("TMPDIR", &path);
        Ok(Self(path))
    }

    // The room lock serializes spawn_full, including its error paths.
    pub fn clear(&self) -> io::Result<()> {
        for entry in fs::read_dir(&self.0)? {
            let path = entry?.path();
            if path.extension().is_some_and(|ext| ext == "svs") {
                fs::remove_file(path)?;
            }
        }
        Ok(())
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = self.clear();
        let _ = fs::remove_dir(&self.0);
    }
}

// Revalidate both handoffs. A modified staging file must never become a
// general-purpose entry point for the script engine.
pub fn verify(path: &str) -> io::Result<()> {
    let file = Path::new(path);
    let invalid = || io::Error::other("unrecognized Classic preset");
    if file.parent() != Some(env::temp_dir().as_path())
        || !file
            .file_name()
            .and_then(|s| s.to_str())
            .is_some_and(|s| s.starts_with("salvo-script-") && s.ends_with(".svs"))
    {
        return Err(invalid());
    }
    let meta = file.symlink_metadata()?;
    if !meta.is_file() || meta.len() > 20000 {
        return Err(invalid());
    }
    let text = fs::read_to_string(file)?;
    if !PRESETS.iter().any(|(_, src)| *src == text) {
        return Err(invalid());
    }
    Ok(())
}
