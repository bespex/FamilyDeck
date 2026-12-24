//! Updates for the AppImage and the Windows installation: at start, Tauri's updater looks for a newer signed release
//! (latest.json of the newest GitHub release) and offers to install it. The request carries nothing
//! about the user. Installed as a .deb, APT keeps the app current, so nothing is checked.

use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

/// The AppImage and the Windows installation bring their updates themselves; a development build does not.
fn updates_itself() -> bool {
    if cfg!(windows) { !cfg!(debug_assertions) } else { std::env::var_os("APPIMAGE").is_some() }
}

pub fn check_in_background(app: &AppHandle, german: bool) {
    if !updates_itself() {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(e) = offer(app, german).await {
            eprintln!("update check failed: {e}");
        }
    });
}

async fn offer(app: AppHandle, german: bool) -> tauri_plugin_updater::Result<()> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(());
    };
    let name = app.config().product_name.clone().unwrap_or_default();
    let (new, old) = (&update.version, &update.current_version);
    let (title, text, install, later) = if german {
        (
            "Neue Version",
            format!("{name} {new} ist da (installiert: {old}).\n\nJetzt installieren? {name} startet danach neu."),
            "Installieren und neu starten",
            "Später",
        )
    } else {
        (
            "Update available",
            format!("{name} {new} is available (installed: {old}).\n\nInstall it now? {name} restarts afterwards."),
            "Install and Restart",
            "Later",
        )
    };
    let handle = app.clone();
    app.dialog()
        .message(text)
        .title(title)
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::OkCancelCustom(install.into(), later.into()))
        .show(move |install| {
            if !install {
                return;
            }
            tauri::async_runtime::spawn(async move {
                match update.download_and_install(|_, _| {}, || {}).await {
                    Ok(()) => handle.restart(),
                    Err(e) => {
                        let (title, text) = if german {
                            ("Update fehlgeschlagen", "Das Update ließ sich nicht installieren:")
                        } else {
                            ("Update failed", "The update could not be installed:")
                        };
                        handle.dialog().message(format!("{text}\n{e}")).title(title).kind(MessageDialogKind::Error).show(|_| {});
                    }
                }
            });
        });
    Ok(())
}
