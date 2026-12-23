import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const directories: string[] = [];

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function deploy(failApiHealth = false, consumeMigrationInput = false) {
  const directory = mkdtempSync(join(tmpdir(), "betna-deploy-test-"));
  directories.push(directory);
  const bin = join(directory, "bin");
  mkdirSync(bin);
  mkdirSync(join(directory, "infra"));
  cpSync(
    join(root, "infra/compose.production-health.yml"),
    join(directory, "infra/compose.production-health.yml"),
  );
  writeFileSync(join(directory, ".env.production"), "");
  // Reproduce the server-only override, including settings the fix must preserve.
  writeFileSync(
    join(directory, "compose.production.yml"),
    JSON.stringify({
      services: {
        api: {
          image: "betna-api:test",
          environment: { API_PORT: "4000" },
          ports: ["127.0.0.1:4101:4000"],
          healthcheck: {
            test: ["CMD", "node", "-e", "process.exit(0)"],
            interval: "15s",
            retries: 10,
          },
        },
        web: { image: "betna-web:test" },
        migrate: { image: "betna-api:test", command: ["migrate"] },
      },
    }),
  );
  const log = join(directory, "commands.jsonl");
  const stub = join(bin, "command-stub");
  // Substitute only external operations: never fetch, build, or restart real services.
  writeFileSync(
    stub,
    `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const command = path.basename(process.argv[1]);
const args = process.argv.slice(2);
fs.appendFileSync(process.env.TEST_COMMAND_LOG, JSON.stringify({command, args}) + '\\n');
if (command === 'docker' && args.includes('run') && process.env.TEST_CONSUME_STDIN === '1') fs.readFileSync(0);
if (command === 'docker' && args.includes('up') && args.at(-1) === 'api' && args.includes('--wait') && process.env.TEST_FAIL_API === '1') process.exit(1);
`,
    { mode: 0o755 },
  );
  for (const command of ["git", "docker", "curl"])
    symlinkSync(stub, join(bin, command));
  const result = spawnSync("bash", ["-s"], {
    encoding: "utf8",
    timeout: 10000,
    // CI streams this script over SSH into bash -s. Children must not consume it.
    input:
      'cd() { builtin cd "$TEST_APP_DIR"; };\n' +
      readFileSync(join(root, "infra/deploy-production.sh"), "utf8"),
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TEST_APP_DIR: directory,
      TEST_COMMAND_LOG: log,
      TEST_FAIL_API: failApiHealth ? "1" : "0",
      TEST_CONSUME_STDIN: consumeMigrationInput ? "1" : "0",
    },
  });
  const commands = readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { command: string; args: string[] });
  return { directory, result, commands };
}

describe("production deployment", () => {
  it("continues the SSH-streamed rollout after a migration process reads stdin", () => {
    const { result, commands } = deploy(false, true);
    expect(result.status, result.stderr).toBe(0);
    expect(
      commands.some(
        ({ command, args }) =>
          command === "docker" && args.includes("up") && args.at(-1) === "web",
      ),
    ).toBe(true);
    expect(commands.at(-1)?.args.at(-1)).toBe("ps");
  });

  it("overrides the server's stale health command while preserving server settings", () => {
    const { directory, result, commands } = deploy();
    expect(result.status, result.stderr).toBe(0);
    const build = commands.find(
      ({ command, args }) => command === "docker" && args.includes("build"),
    )!;
    // Resolve the exact Compose file list used by the real deployment script.
    // Config resolution needs the Docker CLI, but no daemon or credentials.
    const config = spawnSync(
      "docker",
      [
        ...build.args.slice(0, build.args.indexOf("build")),
        "config",
        "--format",
        "json",
      ],
      { cwd: directory, encoding: "utf8" },
    );
    expect(config.status, config.stderr).toBe(0);
    const api = JSON.parse(config.stdout).services.api;
    expect(api.healthcheck.test.slice(0, 3)).toEqual([
      "CMD",
      "/nodejs/bin/node",
      "-e",
    ]);
    expect(api.healthcheck.test[3]).toContain("/health/live");
    expect(api.environment.API_PORT).toBe("4000");
    expect(api.ports[0]).toMatchObject({
      host_ip: "127.0.0.1",
      published: "4101",
      target: 4000,
    });
  });

  it("fails deployment before rolling out web when the API never becomes Docker-healthy", () => {
    const { result, commands } = deploy(true);
    expect(result.status).not.toBe(0);
    expect(
      commands.some(
        ({ command, args }) =>
          command === "docker" && args.includes("up") && args.at(-1) === "web",
      ),
    ).toBe(false);
  });
});
