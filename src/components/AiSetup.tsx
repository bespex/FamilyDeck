// The access to an AI in the settings (T132, D59, docs/ki.md section 4): what was found on this
// computer or a server of the user's, the model, whether it really runs here, a test, its state.
// Kept only after the test. Below it, in a line each, what of the open project may
// go there and what was sent (AiRelease.tsx); everything longer opens as a dialog of its own.

import { useEffect, useRef, useState } from "react";
import { Cloud, Glasses, LoaderCircle, Monitor, RefreshCw, Server, SquareTerminal, Trash2 } from "lucide-react";
import { aiCancel, aiConnect, aiFind, aiInfo, aiModels, aiRemove, type AiError, type AiFound, type AiInfo, type AiProvider } from "../backend";
import { aiErrorText, hostOf, isLocal, isOpen, mayRunHere, tidyUrl, usable } from "../ai/access";
import { plural, t } from "../i18n";
import { update, useApp } from "../store";
import { ReleaseRow, Remains, SentRow } from "./AiRelease";
import { Dlg } from "./Dlg";

const errorOf = (e: unknown): AiError => (e && typeof e === "object" && "code" in e ? (e as AiError) : { code: "offline", message: String(e) });

export function AiSetup() {
  const { ai: info, project, people } = useApp();
  const [ready, setReady] = useState(false);
  const setInfo = (ai: AiInfo | null) => update({ ai });
  const [change, setChange] = useState(false);
  const [error, setError] = useState<AiError | null>(null);
  useEffect(() => void aiInfo().then(setInfo, () => setInfo(null)).then(() => setReady(true)), []);
  const remove = async () => {
    setError(null);
    try {
      await aiRemove();
    } catch (e) {
      setError(errorOf(e));
    }
    setInfo(await aiInfo());
    setChange(false);
  };
  if (!ready) return null;
  return (
    <>
      <p className="dwhat">{t("An AI you choose turns your own words into filters and answers questions about the family tree: with the glasses beside the filter and in the search (Ctrl+K). In the workshop it writes reports. More helpers are planned. FamilyDeck works completely without it, and does the counting itself.")}</p>
      <section className="dcard ailist">
        <div className="airow">
          {info ? info.place === "device" ? <Monitor size={16} /> : <Cloud size={16} /> : <Glasses size={16} />}
          <span>
            <b>
              {info ? info.access.name : t("No AI set up")} {info && <span className="unc mono">{info.access.provider.model}{info.strong !== info.access.provider.model && ` · ${t("reports: {model}", { model: info.strong })}`}</span>}
            </b>
            {info && (
              <span className="unc">
                {info.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: info.to })}
                {info.place === "cloud" && mayRunHere(info.access.provider) && <> {t("The server is on this computer but may pass requests on, so it counts as a service.")}</>}
              </span>
            )}
          </span>
          {info && (
            <button className="btn" title={t("Remove this access and its key")} aria-label={t("Remove this access and its key")} onClick={() => void remove()}>
              <Trash2 size={14} />
            </button>
          )}
          <button className={`btn ${info ? "" : "pri"}`} onClick={() => setChange(true)}>
            {info ? t("Change …") : t("Set up …")}
          </button>
        </div>
        {project && people && <ReleaseRow ai={info} />}
        {info && <SentRow />}
      </section>
      {error && <div className="err" role="alert">{t(aiErrorText(error))}</div>}
      {info && <ProgramNote provider={info.access.provider} />}
      {!!info?.left && <div className="warn-t" role="alert">{t("{n} of Antigravity in ~/.gemini/antigravity-cli/brain could not be deleted. FamilyDeck tries again at the next request and start.", { n: plural(info.left, "transcript") })}</div>}
      {!(project && people) && <div className="foot">{t("Setting it up sends nothing. Data of a project go out only after you release them there; people who may be alive need a release of their own.")}</div>}
      {change && (
        <Dlg over title={t("Set up an AI")} onClose={() => setChange(false)}>
          <AiForm
            before={info}
            onDone={(i) => {
              setInfo(i);
              setChange(false);
            }}
            onClose={() => setChange(false)}
          />
        </Dlg>
      )}
    </>
  );
}

/** What to know about the programs that are used with the user's own sign-in (D60). */
function ProgramNote({ provider, wide }: { provider: AiProvider; wide?: boolean }) {
  if (provider.kind === "openai") return null;
  return (
    <div className={`unc ainotes ${wide ? "aiwide" : ""}`}>
      {t("Unofficial: FamilyDeck starts the program installed on this computer with your own sign-in and uses your quota there. It never sees your password.")}

      <Remains provider={provider} />
    </div>
  );
}

const OTHER = "other";

function AiForm({ before, onDone, onClose }: { before: AiInfo | null; onDone: (i: AiInfo) => void; onClose?: () => void }) {
  const old = before?.access.provider.kind === "openai" ? before.access.provider : null;
  const [found, setFound] = useState<AiFound[] | null>(null);
  /** The place in `found`, or a server typed in; none until the user chooses. */
  const [pick, setPick] = useState<number | typeof OTHER | null>(old ? OTHER : null);
  const [url, setUrl] = useState(old?.url ?? "");
  const [key, setKey] = useState("");
  const [insecure, setInsecure] = useState(!!old?.insecure);
  const [model, setModel] = useState(old?.model ?? "");
  /** For reports; empty: FamilyDeck chooses. */
  const [strong, setStrong] = useState(before?.access.strong ?? "");
  const [models, setModels] = useState<string[] | null>(null);
  // Never answered for the user: without a word it counts as a service
  const [here, setHere] = useState<boolean | null>(before ? before.access.runsHere : null);
  const [busy, setBusy] = useState<"models" | "test" | null>(null);
  const [error, setError] = useState<AiError | null>(null);
  // An answer for a choice that was changed meanwhile is of no use any more
  const turn = useRef(0);

  const look = () => {
    setFound(null);
    void aiFind().then(setFound, () => setFound([]));
  };
  useEffect(look, []);
  // Closing the settings ends a test under way; it must not keep an access nobody waits for
  useEffect(() => () => void aiCancel(), []);

  const chosen = typeof pick === "number" ? found?.[pick] : undefined;
  const provider: AiProvider | null = chosen
    ? { ...chosen.provider, model }
    : pick === OTHER && usable(tidyUrl(url))
      ? { kind: "openai", url: tidyUrl(url), model: model.trim(), ...(isOpen(tidyUrl(url)) && insecure ? { insecure: true } : {}) }
      : null;
  const open = provider?.kind === "openai" && isOpen(provider.url);
  const ready = !!provider?.model && (!open || insecure);

  const load = async (p: AiProvider, k: string) => {
    const mine = ++turn.current;
    setBusy("models");
    setError(null);
    try {
      const r = await aiModels(p, k);
      if (mine !== turn.current) return;
      setModels(r.models);
      if (r.url && pick === OTHER) setUrl(r.url);
      setModel((m) => (r.models.includes(m) ? m : (r.models[0] ?? "")));
    } catch (e) {
      if (mine === turn.current) setError(errorOf(e));
    }
    if (mine === turn.current) setBusy(null);
  };
  const choose = (at: number | typeof OTHER) => {
    if (at === pick) return;
    turn.current++;
    setPick(at);
    setModels(null);
    setBusy(null);
    setError(null);
    setHere(null);
    const f = typeof at === "number" ? found?.[at] : undefined;
    setModel(f?.provider.model ?? "");
    setStrong("");
    if (f) void load(f.provider, "");
  };
  const connect = async () => {
    if (!provider) return;
    const mine = ++turn.current;
    setBusy("test");
    setError(null);
    try {
      const name = chosen?.name ?? (provider.kind === "openai" ? hostOf(provider.url) : provider.kind);
      const i = await aiConnect({ name, provider, runsHere: mayRunHere(provider) && here === true, ...(strong.trim() ? { strong: strong.trim() } : {}) }, pick === OTHER ? key : "");
      if (mine === turn.current) onDone(i);
    } catch (e) {
      if (mine !== turn.current) return;
      setError(errorOf(e));
      setBusy(null);
    }
  };
  const stop = () => {
    turn.current++;
    setBusy(null);
    void aiCancel();
  };
  const testing = busy === "test";

  return (
    <section className="aiform">
      <fieldset disabled={testing}>
        <div className="aihead">
          <b>{t("Found on this computer")}</b>
          <button className="ib" title={t("Look again")} aria-label={t("Look again")} disabled={found === null} onClick={() => { if (typeof pick === "number") { turn.current++; setPick(null); setBusy(null); } look(); }}>
            <RefreshCw size={14} className={found === null ? "spin" : ""} />
          </button>
        </div>
        {found === null ? (
          <span className="unc" role="status">{t("Looking on this computer …")}</span>
        ) : (
          !found.length && <span className="unc">{t("Nothing found. Claude and Antigravity are recognised once installed and signed in, Ollama and LM Studio while they run.")}</span>
        )}
        {found?.map((f, i) => (
          <label className={`aipick ${pick === i ? "on" : ""}`} key={`${f.name}|${f.detail}`}>
            <input type="radio" name="ai" checked={pick === i} onChange={() => choose(i)} />
            {f.provider.kind === "openai" ? <Server size={15} /> : <SquareTerminal size={15} />}
            <b>{f.name}</b>
            <span className="unc">{f.detail}</span>
          </label>
        ))}
        <label className={`aipick ${pick === OTHER ? "on" : ""}`}>
          <input type="radio" name="ai" checked={pick === OTHER} onChange={() => choose(OTHER)} />
          <Cloud size={15} />
          <b>{t("Another server")}</b>
          <span className="unc">{t("LiteLLM, or a provider with a key")}</span>
        </label>

        {pick === OTHER && (
          <div className="aigrid">
            <label htmlFor="ai-url">{t("Address")}</label>
            <input id="ai-url" className="field mono" spellCheck={false} placeholder="https://…/v1" value={url} onChange={(e) => { setUrl(e.target.value); setModels(null); setHere(null); }} onBlur={() => setUrl(tidyUrl(url))} />
            <label htmlFor="ai-key">{t("Key")}</label>
            <span>
              <input id="ai-key" className="field mono" type="password" autoComplete="off" placeholder={old && tidyUrl(url) === old.url ? t("kept from before") : t("only if the server asks for one")} value={key} onChange={(e) => setKey(e.target.value)} />
              <span className="unc small">{t("The key goes into the keyring of the system, never into a file of FamilyDeck.")}</span>
            </span>
            {isOpen(tidyUrl(url)) && (
              <label className="chk aiwide">
                <input type="checkbox" checked={insecure} onChange={(e) => setInsecure(e.target.checked)} /> {t("Allow it without encryption: others in the network could read along")}
              </label>
            )}
          </div>
        )}
        {pick !== null && (
          <div className="aigrid">
            <label htmlFor="ai-model">{t("Model")}</label>
            <span className="line">
              {models?.length ? (
                <select id="ai-model" className="field" value={model} onChange={(e) => setModel(e.target.value)}>
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              ) : (
                <input id="ai-model" className="field mono" spellCheck={false} value={model} onChange={(e) => setModel(e.target.value)} />
              )}
              {pick === OTHER && (
                <button className="btn" disabled={!provider || busy !== null || (open && !insecure)} onClick={() => provider && void load(provider, key)}>
                  {t("Load the models")}
                </button>
              )}
              {busy === "models" && <span className="unc" role="status">{t("Loading the models …")}</span>}
            </span>
            <label htmlFor="ai-strong">{t("For reports")}</label>
            <span>
              {models?.length ? (
                <select id="ai-strong" className="field" value={strong} onChange={(e) => setStrong(e.target.value)}>
                  <option value="">{provider?.kind === "claude" && model.includes("haiku") ? "sonnet" : t("the same model")}</option>
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              ) : (
                <input id="ai-strong" className="field mono" spellCheck={false} placeholder={t("the same model")} value={strong} onChange={(e) => setStrong(e.target.value)} />
              )}
              <span className="unc small">{t("Reports need a model that writes well; filters and questions do with a fast one.")}</span>
            </span>
            {models && !models.length && <span className="unc aiwide">{t("The server names no models for text.")}</span>}
            {provider && <ProgramNote provider={provider} wide />}
          </div>
        )}
        {provider && mayRunHere(provider) && (
          <div className="aihere" role="radiogroup" aria-label={t("Does the model itself run on this computer?")}>
            <b>{t("Does the model itself run on this computer?")}</b>
            <span className="unc">{t("LiteLLM for one also runs here but often passes requests on to a provider.")}</span>
            <label className="chk">
              <input type="radio" name="ai-here" checked={here === true} onChange={() => setHere(true)} /> {t("Yes, it runs here")}
            </label>
            <label className="chk">
              <input type="radio" name="ai-here" checked={here === false} onChange={() => setHere(false)} /> {t("No, or I do not know")}
            </label>
          </div>
        )}
        {provider?.kind === "openai" && provider.model && isLocal(provider.url) && !mayRunHere(provider) && <span className="unc">{t("This model runs elsewhere, by its name.")}</span>}
      </fieldset>
      {error && <div className="err" role="alert">{t(aiErrorText(error))}</div>}
      <div className="line aiacts">
        <button className="btn pri" disabled={!ready || busy !== null || (!!provider && mayRunHere(provider) && here === null)} onClick={() => void connect()}>
          {t("Test and use")}
        </button>
        {testing ? (
          <>
            <LoaderCircle size={15} className="spin" />
            <span className="unc" role="status">{t("Asking the model … (up to a few minutes when it starts)")}</span>
            <button className="btn" onClick={stop}>{t("Cancel")}</button>
          </>
        ) : (
          onClose && <button className="btn" onClick={onClose}>{t("Cancel")}</button>
        )}
      </div>
    </section>
  );
}
