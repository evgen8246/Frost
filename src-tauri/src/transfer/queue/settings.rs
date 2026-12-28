use crate::transfer::message;
use librqbit::limits::LimitsConfig;
use serde::{Deserialize, Serialize};
use std::{
    num::NonZeroU32,
    path::{Path, PathBuf},
};

fn default_theme() -> String {
    "dark".into()
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub download_dir: PathBuf,
    pub language: String,
    pub opacity: f64,
    #[serde(default = "default_theme")]
    pub theme: String,
    pub autostart: bool,
    pub notifications: bool,
    #[serde(default)]
    pub auto_update: bool,
    pub max_active_downloads: u32,
    pub download_limit_bps: u32,
    pub upload_limit_bps: u32,
}

impl Settings {
    pub(super) fn defaults(root: &Path) -> Self {
        Self {
            download_dir: root.into(),
            language: "ru".into(),
            opacity: 1.0,
            theme: default_theme(),
            autostart: false,
            notifications: true,
            auto_update: false,
            max_active_downloads: 3,
            download_limit_bps: 0,
            upload_limit_bps: 0,
        }
    }

    /// Reads settings saved by this or an older Frost. Fields that are missing (added in a
    /// later release) take their default value; unknown fields (written by a newer release)
    /// are ignored. The result is validated.
    pub(super) fn from_saved(saved: &str, root: &Path) -> Result<Self, String> {
        let mut merged = serde_json::to_value(Self::defaults(root)).map_err(message)?;
        let saved: serde_json::Value = serde_json::from_str(saved).map_err(message)?;
        let (Some(base), Some(saved)) = (merged.as_object_mut(), saved.as_object()) else {
            return Err("Сохранённые настройки имеют неизвестный формат.".into());
        };
        for (key, value) in saved {
            if base.contains_key(key) {
                base.insert(key.clone(), value.clone());
            }
        }
        let settings: Self = serde_json::from_value(merged).map_err(message)?;
        settings.validate()?;
        Ok(settings)
    }

    pub(super) fn validate(&self) -> Result<(), String> {
        if self.max_active_downloads == 0 {
            return Err("Укажите хотя бы одну активную загрузку.".into());
        }
        if !matches!(self.language.as_str(), "ru" | "en")
            || !matches!(self.theme.as_str(), "dark" | "light")
            || !(0.0..=1.0).contains(&self.opacity)
        {
            return Err("Некорректные настройки интерфейса.".into());
        }
        if !self.download_dir.is_absolute()
            || self
                .download_dir
                .components()
                .any(|c| c == std::path::Component::ParentDir)
        {
            return Err("Укажите абсолютный путь к папке загрузки.".into());
        }
        self.limits()?;
        Ok(())
    }

    pub(in crate::transfer) fn limits(&self) -> Result<LimitsConfig, String> {
        // rqbit requests a whole peer block from a bucket with one second of burst capacity.
        if [self.download_limit_bps, self.upload_limit_bps]
            .iter()
            .any(|&v| v != 0 && v < 16384)
        {
            return Err("Лимит должен быть нулём или не менее 16 КиБ/с.".into());
        }
        Ok(LimitsConfig {
            download_bps: NonZeroU32::new(self.download_limit_bps),
            upload_bps: NonZeroU32::new(self.upload_limit_bps),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saved_settings_tolerate_added_and_unknown_fields() {
        let root = std::env::temp_dir();
        let root = root.as_path();
        // A profile written before `notifications`, `theme` and the speed limits existed,
        // plus a field from a future release.
        let old = serde_json::json!({
            "downloadDir": root, "language": "en", "opacity": 0.5, "autostart": true,
            "maxActiveDownloads": 2, "futureFlag": true,
        })
        .to_string();
        let settings = Settings::from_saved(&old, root).unwrap();
        assert_eq!(settings.download_dir, root);
        assert_eq!(settings.language, "en");
        assert_eq!(settings.theme, "dark");
        assert_eq!(settings.max_active_downloads, 2);
        assert!(settings.notifications);
        assert!(!settings.auto_update);
        assert_eq!(settings.download_limit_bps, 0);
        assert!(Settings::from_saved("[]", root).is_err());
        assert!(Settings::from_saved(r#"{"maxActiveDownloads":0}"#, root).is_err());
        assert!(Settings::from_saved(r#"{"language":5}"#, root).is_err());
        assert!(Settings::from_saved(r#"{"theme":"neon"}"#, root).is_err());
    }

    #[test]
    fn quotas_match_engine_capacity_and_zero_disables_the_limit() {
        let mut settings = Settings::defaults(Path::new(r"C:\Downloads"));
        assert_eq!(settings.limits().unwrap().download_bps, None);
        settings.download_limit_bps = 16383;
        assert!(settings.limits().is_err());
        settings.download_limit_bps = 16384;
        settings.upload_limit_bps = u32::MAX;
        assert_eq!(
            settings.limits().unwrap().upload_bps.unwrap().get(),
            u32::MAX
        );
        settings.max_active_downloads = 0;
        assert!(settings.validate().is_err());
    }
}
