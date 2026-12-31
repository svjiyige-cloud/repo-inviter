"use client";

import { useLocale, useTranslations } from "next-intl";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  capacities,
  durations,
  state,
  used,
  type Access,
  type Invitation,
  type Repo,
} from "@/lib/team/model";
import { Picker, RepoPicker } from "./picker";
import { Artwork, Icon } from "./art";

type Props = { account: number; login: string; install: string; demo: boolean };
type Data = { links?: Invitation[]; repos?: Repo[] };
const dateFormats = {
  zh: new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }),
  en: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }),
};
function useDateFormat() {
  return useLocale() === "en" ? dateFormats.en : dateFormats.zh;
}
class ApiError extends Error {}
function errorCode(e: unknown) {
  return e instanceof ApiError ? e.message : "request";
}

async function api<T>(account: number, url: string, body?: object): Promise<T> {
  const res = await fetch(
    "/team/api?account=" + account + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  if (res.status === 401 && res.headers.get("X-Team-Session") === "changed") {
    sessionStorage.removeItem("ri-team:" + account);
    location.replace("/team");
    throw new ApiError("session");
  }
  const data = await res.json();
  if (!res.ok) throw new ApiError(data.error || "request");
  return data;
}

function useData(key: string, account: number) {
  const [data, set] = useState<Data>({});
  const [problem, warn] = useState("");
  const generation = useRef(0);
  const sync = useCallback(
    (repos = true) => {
      const current = ++generation.current;
      const tasks = [api<Data>(account, "")];
      if (repos) tasks.push(api<Data>(account, "&repos"));
      let failure = "";
      for (const task of tasks)
        task
          .then((part) => {
            if (generation.current !== current) return;
            set((old) => {
              if (part.links && old.links) {
                const byToken = new Map(old.links.map((l) => [l.token, l]));
                part.links = part.links.map((l) => {
                  const prev = byToken.get(l.token);
                  return prev && JSON.stringify(prev) === JSON.stringify(l) ? prev : l;
                });
              }
              return { ...old, ...part };
            });
            if (repos && !failure) warn("");
          })
          .catch((e) => {
            if (generation.current === current) {
              failure = errorCode(e);
              warn(failure);
            }
          });
    },
    [account],
  );
  useEffect(() => {
    const version = generation.current;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.time > Date.now() - 300000)
          queueMicrotask(() => {
            if (generation.current === version + 1) set(saved.data);
          });
      }
    } catch {}
    sync();
    const focus = () => sync();
    const channel = new BroadcastChannel(key);
    channel.onmessage = () => sync();
    const updates = new BroadcastChannel("ri-invitation-claimed");
    updates.onmessage = () => sync();
    window.addEventListener("focus", focus);
    return () => {
      channel.close();
      updates.close();
      window.removeEventListener("focus", focus);
    };
  }, [key, sync]);
  useEffect(() => {
    if (data.links && data.repos) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ time: Date.now(), data }));
      } catch {}
      if (!performance.getEntriesByName("team-ready").length) {
        performance.mark("team-ready");
        if (process.env.NODE_ENV === "development") {
          const ready = Math.round(performance.now());
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const paint = performance.getEntriesByName("first-contentful-paint")[0];
              console.info("Team preview timings", Math.round(paint?.startTime), ready);
            }),
          );
        }
      }
    }
  }, [key, data]);
  function upsert(link: Invitation) {
    generation.current++;
    set((old) => {
      const rows = old.links ?? [];
      return {
        ...old,
        links: rows.some((l) => l.token === link.token)
          ? rows.map((l) => (l.token === link.token ? link : l))
          : [link, ...rows],
      };
    });
    const channel = new BroadcastChannel(key);
    channel.postMessage("changed");
    channel.close();
  }
  return { ...data, problem, sync, upsert };
}

function Create({
  repos,
  install,
  submit,
  busy,
}: {
  repos?: Repo[];
  install: string;
  busy: boolean;
  submit: (repo: Repo, access: Access, days: number, limit: number) => void;
}) {
  const t = useTranslations("team");
  const [choice, choose] = useState(0);
  const [grant, setGrant] = useState<Access>("pull");
  const [days, setDays] = useState(7);
  const [limit, setLimit] = useState(1);
  const repo = repos?.find((r) => r.id === choice) ?? (!choice ? repos?.[0] : null);
  useEffect(() => {
    if (!choice && repo) queueMicrotask(() => choose(repo.id));
  }, [choice, repo]);
  const access = repo?.personal ? "push" : grant;
  const needsInstall = !!install && repos?.length === 0;
  return (
    <section className="panel composer">
      <h2>
        <Icon name="plus" size={20} />
        {t("new")}
      </h2>
      <div className="field">
        <label htmlFor="repository">{t("repository")}</label>
        {install && !needsInstall && (
          <a className="textBtn" href={install} target="_blank" rel="noreferrer">
            {t("manage")}
            <Icon name="external" size={14} />
          </a>
        )}
      </div>
      {needsInstall ? (
        <a className="installRepo" href={install} target="_blank" rel="noreferrer">
          <Icon name="repo" />
          {t("install")}
          <Icon name="external" size={16} />
        </a>
      ) : (
        <RepoPicker
          repos={repos}
          repo={repo}
          onChange={(id) => {
            choose(id);
            setGrant("pull");
          }}
        />
      )}
      {needsInstall && <p className="hint">{t("setup")}</p>}
      <div className="field">{t("access")}</div>
      <div className="segments">
        {(["pull", "push"] as const).map((p) => (
          <button
            key={p}
            disabled={p === "pull" && repo?.personal}
            aria-pressed={access === p}
            onClick={() => setGrant(p)}
          >
            <Icon name={p === "pull" ? "eye" : "edit"} size={16} />
            {t(p)}
          </button>
        ))}
      </div>
      {repo?.personal && <p className="hint">{t("personal")}</p>}
      <div className="pair">
        <div>
          <div className="field">{t("duration")}</div>
          <Picker
            name={t("duration")}
            value={String(days)}
            onChange={(v) => setDays(Number(v))}
            items={durations.map((n) => ({ value: String(n), label: t("days", { n }) }))}
            icon={<Icon name="time" size={16} />}
          />
        </div>
        <div>
          <div className="field">{t("capacity")}</div>
          <Picker
            name={t("capacity")}
            value={String(limit)}
            onChange={(v) => setLimit(Number(v))}
            items={capacities.map((n) => ({ value: String(n), label: t("people", { n }) }))}
            icon={<Icon name="users" size={16} />}
          />
        </div>
      </div>
      <button
        className="primary"
        disabled={!repo || busy}
        onClick={() => repo && submit(repo, access, days, limit)}
      >
        <Icon name="link" />
        {t(busy ? "generating" : "generate")}
      </button>
      <small>
        <Icon name="lock" size={13} />
        {t("notice")}
      </small>
    </section>
  );
}
type RowProps = { link: Invitation; now: number; open: (token: string) => void; fresh: boolean };
function Copy({ token }: { token: string }) {
  const t = useTranslations("team");
  const [done, set] = useState(false);
  return (
    <button
      className="copy"
      onClick={async () => {
        const url = location.origin + "/team/join/" + token;
        try {
          await navigator.clipboard.writeText(url);
          set(true);
          setTimeout(() => set(false), 1800);
        } catch {
          window.prompt(t("copyPrompt"), url);
        }
      }}
    >
      <Icon name={done ? "check" : "copy"} size={15} />
      {t(done ? "copied" : "copy")}
    </button>
  );
}
const Row = memo(function Row({ link, now, open, fresh }: RowProps) {
  const t = useTranslations("team");
  const fmt = useDateFormat();
  const status = state(link, now);
  const valid = status === "active";
  return (
    <li className={fresh ? "fresh" : ""}>
      <button className="info" onClick={() => open(link.token)}>
        <span className="repoName">
          <strong>{link.repo.full}</strong>
          <em className={valid ? "active" : ""}>{t("status." + status)}</em>
        </span>
        <span className="meta">
          <span>{t(link.access)}</span>
          <span>
            <Icon name="users" size={14} />
            {used(link)} / {link.limit}
          </span>
          <span>
            <Icon name="time" size={14} />
            {t("expires", { date: fmt.format(link.expires) })}
          </span>
        </span>
      </button>
      {valid && <Copy token={link.token} />}
      <button
        className="more"
        aria-label={t("detailsFor", { repo: link.repo.full })}
        title={t("actions")}
        onClick={() => open(link.token)}
      >
        <Icon name="more" />
      </button>
    </li>
  );
});

export function Workspace({ account, login, install, demo }: Props) {
  const t = useTranslations("team");
  const fmt = useDateFormat();
  const key = "ri-team:" + account;
  const { links, repos, sync, upsert, problem } = useData(key, account);
  const [filter, pick] = useState("all");
  const [query, search] = useState("");
  const [active, open] = useState("");
  const [fresh, mark] = useState("");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [now, tick] = useState(0);
  const request = useRef({ params: "", id: "" });
  const dialog = useRef<HTMLDialogElement>(null);
  const detail = links?.find((l) => l.token === active);
  useEffect(() => {
    const update = () => tick(Date.now());
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (active) dialog.current?.showModal();
  }, [active]);
  const rows = links?.filter(
    (l) =>
      (filter === "all" || state(l, now) === filter) &&
      l.repo.full.toLowerCase().includes(query.toLowerCase().trim()),
  );
  async function create(repo: Repo, access: Access, days: number, limit: number) {
    if (busy) return;
    wait(true);
    warn("");
    const params = { repository: repo.id, access, days, limit };
    if (request.current.params !== JSON.stringify(params))
      request.current = { params: JSON.stringify(params), id: crypto.randomUUID() };
    try {
      const { link } = await api<{ link: Invitation }>(account, "", {
        ...params,
        action: "create",
        request: request.current.id,
      });
      request.current.params = "";
      upsert(link);
      search("");
      pick("all");
      mark(link.token);
      open(link.token);
    } catch (e) {
      warn(errorCode(e));
      sync();
    } finally {
      wait(false);
    }
  }
  async function revoke(link: Invitation) {
    if (!confirm(t("confirmRevoke"))) return;
    wait(true);
    warn("");
    try {
      const data = await api<{ link: Invitation }>(account, "", { action: "revoke", token: link.token });
      upsert(data.link);
      dialog.current?.close();
    } catch (e) {
      warn(errorCode(e));
      sync();
    } finally {
      wait(false);
    }
  }
  return (
    <main className="wrap">
      <div className="intro">
        <div>
          <h1>{t("title")}</h1>
          <p>{t("intro")}</p>
        </div>
        <Artwork />
      </div>
      <div className="account">
        <span className="avatar">{login[0].toUpperCase()}</span>
        <strong>{login}</strong>
        <form action="/team/auth" method="post" onSubmit={() => sessionStorage.removeItem(key)}>
          <button name="logout" value="1">
            {t("logout")}
          </button>
        </form>
      </div>
      {(problem || error) && (
        <div className="warning" role="alert">
          {t("errors." + (error || problem))}{" "}
          <button
            onClick={() => {
              warn("");
              sync();
            }}
          >
            {t("retry")}
          </button>
          {(error || problem) === "reauthorize" && (
            <form action="/team/auth" method="post">
              <button>{t("reauthorize")}</button>
            </form>
          )}
        </div>
      )}
      <div className="columns">
        <Create repos={repos} install={install} submit={create} busy={busy} />
        <section className="panel history">
          <div className="toolbar">
            <h2>
              {t("history")} <small>{links?.length}</small>
            </h2>
            <label className="search">
              <Icon name="search" size={16} />
              <input
                type="search"
                aria-label={t("search")}
                placeholder={t("search")}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <Picker
              kind="filters"
              name={t("filter")}
              value={filter}
              onChange={pick}
              icon={<Icon name="filter" size={16} />}
              items={["all", "active", "full", "expired", "revoked"].map((f) => ({
                value: f,
                label: t("status." + f),
              }))}
            />
          </div>
          {rows?.length ? (
            <ul>
              {rows.map((l) => (
                <Row key={l.token} now={now} link={l} fresh={l.token === fresh} open={open} />
              ))}
            </ul>
          ) : (
            <p className="empty">{t(!links ? "loading" : links.length ? "noResults" : "empty")}</p>
          )}
        </section>
      </div>
      {demo && <footer>{t("footer")}</footer>}
      <dialog
        className="panel details"
        ref={dialog}
        onClose={() => {
          open("");
          mark("");
        }}
      >
        {detail && (
          <>
            <div className="toolbar">
              <h2>{t(fresh === active ? "created" : "details")}</h2>
              <button className="more" aria-label={t("close")} onClick={() => dialog.current?.close()}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <h3>{detail.repo.full}</h3>
            <p>
              {t(detail.access)} · {t("count", { used: used(detail), limit: detail.limit })} ·{" "}
              {t("expires", { date: fmt.format(detail.expires) })}
            </p>
            {state(detail, now) === "active" ? (
              <div className="share">
                <input
                  readOnly
                  aria-label={t("link")}
                  onFocus={(e) => e.target.select()}
                  value={location.origin + "/team/join/" + active}
                />
                <Copy token={active} />
              </div>
            ) : (
              <p>{t("status." + state(detail, now))}</p>
            )}
            {demo && state(detail, now) === "active" && (
              <a className="textBtn mt-3" href={"/team/join/" + active} target="_blank" rel="noreferrer">
                {t("previewJoin")} <Icon name="external" size={14} />
              </a>
            )}
            <h4>{t("activity")}</h4>
            {detail.claims.length ? (
              detail.claims.map((c) => (
                <p key={c.id}>
                  @{c.login} · {t("claim." + c.status)} · {fmt.format(c.at)}
                </p>
              ))
            ) : (
              <p>{t("noActivity")}</p>
            )}
            {error && <p className="warning">{t("errors." + error)}</p>}
            {state(detail, now) === "active" && (
              <button disabled={busy} className="danger" onClick={() => revoke(detail)}>
                {t("revoke")}
              </button>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}
