# Exercise 1 · MCP server

Your hand-written MCP server lives in this folder. Write it in any language you like. The full task is on the exercise page; this file is the short version plus your notes.

## What is already here

| File | What it is |
|---|---|
| `lectures.json` | The course lectures. Your first tool reads this file. |
| `messages.jsonl` | The messages a client sends, in order, with what your server must answer. |
| `check.mjs` | The self-check. It starts your server, sends those messages and tells you what is wrong. |

## The two tools

1. **`find_lecture`**: everyone writes this one. Input: `number` (1 to 10). It returns the title and topics of that lecture from `lectures.json`. A number outside the range is not a crash and not a protocol error: it is a result with `isError: true` and a readable message.
2. **One of your own**: anything useful that reads local data. Give it a description a model can choose by. Every tool needs one: the self-check applies the same rule to all of them, because a description is the only thing a model reads when it decides what to call.

## Where this goes next

Do not throw this folder away after Exercise 1. From Exercise 3 it becomes **your project's own MCP server**: the same protocol loop, with the tools rewired from `lectures.json` to your real data. Its tools call exactly the same service functions your HTTP routes call, so a tool obeys the same rules an API request does, and it carries a user (the `MCP_TOKEN` in `.env.example`) so it may do what that person may do and no more.

That is the whole design, and it is one sentence: **one set of rules, two front doors.** An MCP tool that writes its own database query is a second way into your data with none of your rules on it, and Exercise 5 is very good at finding those.

Add an `mcp` script to `package.json` (`"mcp": "node mcp-server/server.js"`) so your agent, CI and the lecturer can all start the server the same way.

## Run the self-check

```bash
node mcp-server/check.mjs -- <your start command>
# for example
node mcp-server/check.mjs -- node mcp-server/server.js
node mcp-server/check.mjs -- python3 mcp-server/server.py
# once you have added the mcp script
node mcp-server/check.mjs -- npm run --silent mcp
```

It prints one line per check. Fix the failures yourself: the agent may explain a message or review your handler, but it must not write the protocol code for you.

## How to start it
<!-- The exact command, so the lecturer can run your server too. -->
npm run --silent mcp
## Session transcript
<!-- Paste one full session: initialize, the reply, tools/list, one good tools/call, one that fails. -->

echo 'Workspace ready. Start the agent with: gemini'
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ echo 'Workspace ready. Start the agent with: gemini'
Workspace ready. Start the agent with: gemini
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ node mcp-server/server.js
^C
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ node mcp-server/server.js
^C
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ npm init -y
npm pkg set scripts.mcp="node mcp-server/server.js"
node mcp-server/check.mjs -- npm run --silent mcp
Wrote to /workspaces/webdev-273223030/package.json:

{
  "name": "webdev-273223030",
  "version": "1.0.0",
  "description": "This repository is your workspace for the whole course: Exercise 1 in `mcp-server/`, and your project (Exercises 2–5) in the rest of it. Everything runs in your browser through GitHub Codespaces, so nothing needs to be installed on your laptop.",
  "main": "index.js",
  "directories": {
    "doc": "docs"
  },
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "repository": {
    "type": "git",
    "url": "git+https://github.com/grownman21/webdev-273223030.git"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "bugs": {
    "url": "https://github.com/grownman21/webdev-273223030/issues"
  },
  "homepage": "https://github.com/grownman21/webdev-273223030#readme"
}



ok   initialize answered
ok   notification gets no reply
ok   tools/list returns your tools
ok   find_lecture has an input schema
ok   find_lecture has a real description
ok   a second tool of your own
ok   every tool has a real description
ok   find_lecture returns lecture 5
ok   a lecture that does not exist is a tool error
ok   unknown tool is a protocol error (-32602)
ok   unknown method is a protocol error (-32601)
ok   nothing but protocol on stdout

12/12 checks passed
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ "scripts": { "mcp": "node mcp-server/server.js" }
bash: scripts:: command not found
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ npm init -y
Wrote to /workspaces/webdev-273223030/package.json:

{
  "name": "webdev-273223030",
  "version": "1.0.0",
  "description": "This repository is your workspace for the whole course: Exercise 1 in `mcp-server/`, and your project (Exercises 2–5) in the rest of it. Everything runs in your browser through GitHub Codespaces, so nothing needs to be installed on your laptop.",
  "main": "index.js",
  "directories": {
    "doc": "docs"
  },
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1",
    "mcp": "node mcp-server/server.js"
  },
  "repository": {
    "type": "git",
    "url": "git+https://github.com/grownman21/webdev-273223030.git"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "bugs": {
    "url": "https://github.com/grownman21/webdev-273223030/issues"
  },
  "homepage": "https://github.com/grownman21/webdev-273223030#readme"
}



@grownman21 ➜ /workspaces/webdev-273223030 (main) $ npm pkg set scripts.mcp="node mcp-server/server.js"
@grownman21 ➜ /workspaces/webdev-273223030 (main) $ node mcp-server/check.mjs -- npm run --silent mcp
ok   initialize answered
ok   notification gets no reply
ok   tools/list returns your tools
ok   find_lecture has an input schema
ok   find_lecture has a real description
ok   a second tool of your own
ok   every tool has a real description
ok   find_lecture returns lecture 5
ok   a lecture that does not exist is a tool error
ok   unknown tool is a protocol error (-32602)
ok   unknown method is a protocol error (-32601)
ok   nothing but protocol on stdout

12/12 checks passed
@grownman21 ➜ /workspaces/webdev-273223030 (main) $

## The description experiment
<!-- Three sentences: what you changed in the description, whether the model chose the tool differently, and why you think so. -->
I changed the tool descriptions to something vague and the answers where the same. I think thats because our data is very short.
