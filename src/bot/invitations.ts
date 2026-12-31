import { createAppAuth } from "@octokit/auth-app";
import { config, preview } from "../lib/team/settings";
import type { Claim, Invitation, Member, Repo } from "../lib/team/model";

export class GithubApiError extends Error {
  constructor(public status: number) {
    super("GitHub returned HTTP " + status);
  }
}

type Installation = {
  id: number;
  suspended_at: string | null;
  permissions: { administration?: string };
};
type Repository = {
  id: number;
  full_name: string;
  owner: { type: string };
  private: boolean;
  archived: boolean;
  disabled: boolean;
  permissions?: { admin?: boolean };
};

async function request(token: string, path: string, method = "GET", body?: object) {
  return fetch("https://api.github.com" + path, {
    method,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "User-Agent": "repo-inviter",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
}

async function read<T>(token: string, path: string): Promise<T> {
  const res = await request(token, path);
  if (!res.ok) throw new GithubApiError(res.status);
  return res.json();
}

async function pages<T>(token: string, path: string, key: string) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await read<Record<string, T[]>>(token, path + "?per_page=100&page=" + page);
    items.push(...result[key]);
    if (result[key].length < 100) return items;
  }
}

export function eligible(r: Repository) {
  return (
    r.private === true &&
    !r.archived &&
    !r.disabled &&
    r.permissions?.admin === true &&
    ["User", "Organization"].includes(r.owner.type)
  );
}

export async function repositories(token: string): Promise<Repo[]> {
  if (process.env.NODE_ENV === "development" && preview())
    return (await import("../lib/team/sandbox")).sampleRepos;
  const installations = await pages<Installation>(token, "/user/installations", "installations");
  const repos: Repo[] = [];
  for (const inst of installations) {
    if (inst.suspended_at || inst.permissions.administration !== "write") continue;
    const rows = await pages<Repository>(
      token,
      "/user/installations/" + inst.id + "/repositories",
      "repositories",
    );
    for (const r of rows) {
      if (eligible(r))
        repos.push({
          id: r.id,
          full: r.full_name,
          personal: r.owner.type === "User",
          installation: inst.id,
        });
    }
  }
  return repos.sort((a, b) => a.full.localeCompare(b.full));
}

type Outcome = Claim["status"];
export async function deliver(link: Invitation, user: Member, reconcile: boolean): Promise<Outcome> {
  if (preview()) return "joined";
  try {
    const repo = link.repo;
    const auth = createAppAuth(config());
    const { token } = await auth({
      type: "installation",
      installationId: repo.installation,
      repositoryIds: [repo.id],
      permissions: { administration: "write", metadata: "read" },
    });
    return await inviteWithToken(link, user, reconcile, token);
  } catch {
    return reconcile ? "checking" : "failed";
  }
}

export async function inviteWithToken(
  link: Invitation,
  user: Member,
  reconcile: boolean,
  token: string,
): Promise<Outcome> {
  const repo = link.repo;
  let writeStarted = false;
  try {
    const path = "/repos/" + repo.full;
    const collaborator = path + "/collaborators/" + encodeURIComponent(user.login);
    const [current, issuer, existing] = await Promise.all([
      read<Repository>(token, path),
      read<{ user?: { id: number }; permission: string }>(
        token,
        path + "/collaborators/" + encodeURIComponent(link.issuer) + "/permission",
      ),
      request(token, collaborator),
    ]);
    if (
      current.id !== repo.id ||
      current.full_name !== repo.full ||
      !current.private ||
      current.archived ||
      current.disabled ||
      current.owner.type !== (repo.personal ? "User" : "Organization") ||
      issuer.permission !== "admin" ||
      issuer.user?.id !== link.creator
    )
      return reconcile ? "checking" : "failed";
    // PUT can change existing permissions. Never use it to test membership.
    if (existing.status === 204) return reconcile ? "joined" : "already";
    if (existing.status !== 404) return reconcile ? "checking" : "failed";
    let invitation: { id: number; invitee?: { id: number } } | undefined;
    if (reconcile) {
      for (let page = 1; ; page++) {
        const rows = await read<{ id: number; invitee?: { id: number } }[]>(
          token,
          path + "/invitations?per_page=100&page=" + page,
        );
        invitation = rows.find((i) => i.invitee?.id === user.id);
        if (invitation || rows.length < 100) break;
      }
      if (!invitation) return "checking";
    } else {
      writeStarted = true;
      const result = await request(
        token,
        collaborator,
        "PUT",
        repo.personal ? {} : { permission: link.access },
      );
      if (result.status === 204) return "joined";
      if (result.status !== 201)
        return [401, 403, 404, 422].includes(result.status) ? "failed" : "checking";
      invitation = await result.json();
    }
    if (invitation?.invitee?.id !== user.id || !Number.isSafeInteger(invitation.id)) return "checking";
    const accepted = await request(
      user.token,
      "/user/repository_invitations/" + invitation.id,
      "PATCH",
    ).catch(() => null);
    return accepted?.status === 204 ? "joined" : "pending";
  } catch {
    return writeStarted || reconcile ? "checking" : "failed";
  }
}
