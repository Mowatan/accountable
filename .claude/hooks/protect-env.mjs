// Claude Code PreToolUse hook: blocks any edit to .env, where your own keys go. It covers the file tools,
// and shell commands that would write to, copy or move over, or delete it. Reading isn't its job:
// .claude/settings.json denies reading .env separately.

import { readFileSync } from "node:fs";
import { basename } from "node:path";

const { tool_name: tool, tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8") || "{}");

const isEnv = (path) => typeof path === "string" && basename(path.replace(/\\/g, "/")) === ".env";

// .env as a whole word or the end of a path, but not .env.example or .envrc.
const ENV = String.raw`(?:^|[\s"'=/\\:])\.env(?=$|[\s"';|&)<>])`;
const REDIRECT = new RegExp(String.raw`>{1,2}\s*["']?(?:[^\s"']*[/\\])?\.env(?=$|[\s"';|&)])`);
const WRITE_COMMANDS =
  /\b(?:tee|sed\s+-i|perl\s+-\w*i|truncate|touch|cp|mv|rm|dd|ln|install|unlink|shred|Set-Content|Add-Content|Out-File|Clear-Content|New-Item|Remove-Item|Copy-Item|Move-Item|Rename-Item|WriteAllText|WriteAllLines|AppendAllText)\b/i;

function editsEnv() {
  if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
    return isEnv(input.file_path ?? input.notebook_path);
  }
  if (["Bash", "PowerShell"].includes(tool) && typeof input.command === "string") {
    const command = input.command;
    return REDIRECT.test(command) || (new RegExp(ENV).test(command) && WRITE_COMMANDS.test(command));
  }
  return false;
}

if (editsEnv()) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          ".env holds the user's own keys, so a hook blocks Claude from editing it. Ask the user to make the change themselves.",
      },
    }),
  );
}
