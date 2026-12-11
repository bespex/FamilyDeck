// The Mini-GOV on this computer (docs/orte.md section 9): a short guide to the download, the file
// chosen once, its state. Shown once at the first start and always in the settings. Its licence lets
// KinDeck keep the file only as it is, so the user downloads it; KinDeck ships nothing of it.

import { useEffect, useState } from "react";
import { ExternalLink, FileUp, Trash2 } from "lucide-react";
import { govInfo, govInstall, govRemove, openGovPage, pickGov, type GovInfo } from "../backend";
import { placesChanged } from "../actions";
import { t, tError } from "../i18n";

const GOV_PAGE = "http://www.genealogy.net/gov/minigov/";

export function GovSetup() {
  const [info, setInfo] = useState<GovInfo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void govInfo().then(setInfo, () => setInfo(null)), []);
  const choose = async () => {
    setError(null);
    try {
      const path = await pickGov(t("Choose the Mini-GOV file"));
      if (!path) return;
      setBusy(true);
      setInfo(await govInstall(path));
      await placesChanged();
    } catch (e) {
      setError(tError(String(e)));
    }
    setBusy(false);
  };
  const remove = async () => {
    await govRemove();
    setInfo(null);
    await placesChanged();
  };
  return (
    <div className="gov">
      <p>
        {t("The Mini-GOV of the Verein für Computergenealogie knows hamlets, places gone, the German names of places in Poland and Russia, and places in the US. With it, nearly every place of a family file lies on the map.")}
      </p>
      {info ? (
        <div className="line" style={{ gap: 8 }}>
          <span className="grow">
            <b>{t("Installed")}</b> · {info.file}
            <br />
            <span className="unc">{t("{n} places with coordinates", { n: info.places.toLocaleString() })}</span>
          </span>
          <button className="btn" disabled={busy} onClick={() => void choose()}>
            <FileUp size={14} /> {t("Replace …")}
          </button>
          <button className="btn" disabled={busy} title={t("Remove")} onClick={() => void remove()}>
            <Trash2 size={14} />
          </button>
        </div>
      ) : (
        <ol className="steps">
          <li>
            {t("Open the Mini-GOV page:")}{" "}
            <button className="lnk" style={{ border: 0, background: "none", padding: 0, font: "inherit" }} onClick={() => openGovPage().catch((e) => setError(`${tError(String(e))} · ${GOV_PAGE}`))}>
              genealogy.net/gov/minigov <ExternalLink size={12} />
            </button>
          </li>
          <li>{t("Download the file gov-data_<date>.txt there, the whole of it (about 25 MB as zip). Do not choose an extract by country or kind.")}</li>
          <li>
            {t("Choose it here, zipped or unpacked:")}{" "}
            <button className="btn" disabled={busy || info === undefined} onClick={() => void choose()}>
              <FileUp size={14} /> {busy ? t("Reading …") : t("Choose file …")}
            </button>
          </li>
        </ol>
      )}
      {error && <div className="err">{error}</div>}
      <div className="foot">
        {t("GOV, CC BY-ND 4.0. KinDeck keeps the file unchanged on this computer and passes nothing on; reading it takes a few seconds, once.")}{" "}
        {info && t("{n} entries in the file.", { n: info.entries.toLocaleString() })}
      </div>
    </div>
  );
}
