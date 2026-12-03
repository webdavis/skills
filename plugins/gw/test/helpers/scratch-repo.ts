import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// This machine's own git settings, such as signing every commit, would slow the scratch repositories or stall them.
const WITHOUT_THIS_MACHINES_GIT_CONFIG = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

export class ScratchRepo {
  readonly path = realpathSync(mkdtempSync(join(tmpdir(), "gw-completion-")));

  constructor() {
    this.git("init", "--quiet", "--initial-branch=main");
    this.git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "--quiet",
      "--allow-empty",
      "-m",
      "start",
    );
  }

  branch(name: string): this {
    this.git("branch", name);
    return this;
  }

  worktree(branch: string): this {
    this.git("worktree", "add", "--quiet", "-b", branch, `${this.path}-${branch}`);
    return this;
  }

  worktreeIn(folder: string, branch: string): this {
    this.git("worktree", "add", "--quiet", "-b", branch, `${this.path}/../${folder}`);
    return this;
  }

  onNewBranch(branch: string): this {
    this.git("switch", "--quiet", "-c", branch);
    return this;
  }

  commit(subject: string): this {
    this.git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "--quiet",
      "--allow-empty",
      "-m",
      subject,
    );
    return this;
  }

  config(key: string, value: string): this {
    this.git("config", key, value);
    return this;
  }

  removeWorktree(branch: string): this {
    this.git("worktree", "remove", `${this.path}-${branch}`);
    return this;
  }

  get name(): string {
    return this.path.split("/").pop()!;
  }

  detachedWorktree(): this {
    this.git("worktree", "add", "--quiet", "--detach", `${this.path}-detached`);
    return this;
  }

  onGitHub(...branches: string[]): this {
    const origin = `${this.path}-origin`;
    Bun.spawnSync(["git", "init", "--quiet", "--bare", origin], { env: WITHOUT_THIS_MACHINES_GIT_CONFIG });
    this.git("remote", "add", "origin", origin);
    for (const branch of branches) this.git("push", "--quiet", "origin", `HEAD:refs/heads/${branch}`);
    this.git("fetch", "--quiet", "origin");
    this.git("remote", "set-head", "origin", branches[0]!);
    return this;
  }

  file(path: string): this {
    mkdirSync(join(this.path, dirname(path)), { recursive: true });
    writeFileSync(join(this.path, path), "");
    return this;
  }

  private git(...args: string[]): void {
    const result = Bun.spawnSync(["git", ...args], { cwd: this.path, env: WITHOUT_THIS_MACHINES_GIT_CONFIG });
    if (result.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  }
}

export function notARepository(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), "not-a-repo-")));
}
