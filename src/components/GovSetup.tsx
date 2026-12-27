// The Mini-GOV on this computer (docs/orte.md section 9): a short guide to the download, the file
// chosen once, its state. Shown once at the first start and always in the settings. Its licence lets
// FamilyDeck keep the file only as it is, so the user downloads it; FamilyDeck ships nothing of it.

import { useEffect, useState } from "react";
import { Check, Download, ExternalLink, FileUp, Landmark, LoaderCircle, Trash2 } from "lucide-react";
import { downloadGov, govInfo, govInstall, govRemove, openGovPage, pickGov, type GovInfo } from "../backend";
import { placesChanged } from "../actions";
import { t, tError } from "../i18n";

const GOV_PAGE = "http://www.genealogy.net/gov/minigov/";

/** `onChange` hears whether a Mini-GOV is installed, so a dialog around can say "Done". */
export function GovSetup({ onChange }: { onChange?: (installed: boolean) => void }) {
  const [info, setInfoState] = useState<GovInfo | null | undefined>(undefined);
  // What FamilyDeck is doing: reading the file, then placing the open project's places anew
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The download the button asked for: started in the browser, or only the page could be opened
  const [loaded, setLoaded] = useState<"file" | "page" | null>(null);
  const setInfo = (i: GovInfo | null) => {
    setInfoState(i);
    onChange?.(!!i);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void govInfo().then(setInfo, () => setInfo(null)), []);
  const choose = async () => {
    setError(null);
    try {
      const path = await pickGov(t("Choose the Mini-GOV file"));
      if (!path) return;
      setBusy(t("Reading the Mini-GOV … (a few seconds)"));
      const i = await govInstall(path);
      setBusy(t("Placing the places anew …"));
      await placesChanged();
      setInfo(i);
    } catch (e) {
      setError(tError(String(e)));
    }
    setBusy(null);
  };
  const failed = (e: unknown) => setError(`${tError(String(e))} · ${GOV_PAGE}`);
  const download = () => {
    setError(null);
    downloadGov().then((file) => setLoaded(file ? "file" : "page"), failed);
  };
  const remove = async () => {
    setBusy(t("Placing the places anew …"));
    await govRemove();
    await placesChanged();
    setInfo(null);
    setBusy(null);
  };
  const state = busy ? (
    <span className="dstate busy">{t("Working …")}</span>
  ) : info ? (
    <span className="dstate ok">
      <Check size={13} /> {t("Installed")}
    </span>
  ) : info === null ? (
    <span className="dstate miss">{t("Not installed")}</span>
  ) : null;
  const head = (
    <div className="dch">
      <Landmark size={16} />
      <b>Mini-GOV</b>
      <span className="unc">{t("gov.genealogy.net · CC BY-ND 4.0 · optional")}</span>
      <span className="grow" />
      {state}
    </div>
  );
  if (busy)
    return (
      <div className="gov">
        {head}
        <div className="govbusy" role="status">
          <LoaderCircle size={22} className="spin" />
          <b>{busy}</b>
        </div>
      </div>
    );
  return (
    <div className="gov">
      {head}
      <p className="dwhat">
        {t("It adds places GeoNames lacks: small parts of villages and farms, villages that are gone, former German place names, and places outside Europe, in the US for one.")}
      </p>
      {info ? (
        <div className="line" style={{ gap: 8 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{t("{n} places with coordinates", { n: info.places.toLocaleString() })}</b>
            <br />
            <span className="unc mono">{info.file}</span>
          </span>
          <button className="btn" onClick={() => void choose()}>
            <FileUp size={14} /> {t("Replace …")}
          </button>
          <button className="btn" title={t("Remove")} onClick={() => void remove()}>
            <Trash2 size={14} />
          </button>
        </div>
      ) : (
        <ol className="steps">
          <li>
            <div className="govpick">
              <span>{t("Download the file (about 25 MB). Your browser saves it, usually in “Downloads”.")}</span>
              <button className="btn pri" onClick={download}>
                <Download size={14} /> {t("Download")}
              </button>
            </div>
            {loaded === "file" && <span className="unc">{t("The download has started in the browser. When it is finished, go on below.")}</span>}
            {loaded === "page" && <div className="govhint">{t("The newest file could not be found. On the page now open, take the one named gov-data_ followed only by numbers, without a country code or “names”.")}</div>}
            <button className="lnk" style={{ border: 0, background: "none", padding: 0, font: "inherit", fontSize: 12 }} onClick={() => openGovPage().catch(failed)}>
              {t("All files at genealogy.net")} <ExternalLink size={12} />
            </button>
          </li>
          <li>
            <div className="govpick">
              <span>{t("Then choose the downloaded file here (no need to unpack it).")}</span>
              <button className="btn" disabled={info === undefined} onClick={() => void choose()}>
                <FileUp size={14} /> {t("Choose file …")}
              </button>
            </div>
          </li>
        </ol>
      )}
      {error && <div className="err">{error}</div>}
      <div className="foot">
        {t("GOV, CC BY-ND 4.0. FamilyDeck keeps the file unchanged on this computer and passes nothing on; reading it takes a few seconds, once.")}{" "}
        {info && t("{n} entries in the file.", { n: info.entries.toLocaleString() })}
      </div>
    </div>
  );
}
