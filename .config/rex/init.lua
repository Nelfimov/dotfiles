-- Rex reads this on `rex config reload`. The actions show in the command
-- palette and run with `rex do NAME`. Keys follow herdr: ctrl+b prefix.
local terminal = "com.superlogical.terminal"

rex.bind("cmd+shift+h", "pane.split", { direction = "left" })
rex.bind("cmd+shift+j", "pane.split", { direction = "down" })
rex.bind("cmd+shift+k", "pane.split", { direction = "up" })
rex.bind("cmd+shift+l", "pane.split", { direction = "right" })

rex.bind("cmd+alt+h", "pane.focus", { direction = "left" })
rex.bind("cmd+alt+j", "pane.focus", { direction = "down" })
rex.bind("cmd+alt+k", "pane.focus", { direction = "up" })
rex.bind("cmd+alt+l", "pane.focus", { direction = "right" })

-- One rule per command: the words after `pi`, as Pi reports them.
local function trust_pi(name, ...)
	rex.set("resume.trust.pi_" .. name, { command = { "pi", ... } })
end

local id = rex.match.uuid
trust_pi("plain", "--session", id)
trust_pi("readonly", "--session", id, "-t", "read,grep,find,ls")
trust_pi("readonly_noext", "--session", id, "-t", "read,grep,find,ls", "--no-extensions")
-- A separate profile set with PI_CODING_AGENT_DIR and PI_CODING_AGENT_SESSION_DIR: absolute paths, before --session
trust_pi(
	"work",
	"--agent-dir",
	"/home/nelfimov/.pi/work/agent",
	"--session-dir",
	"/home/nelfimov/.pi/work/agent/sessions",
	"--session",
	id
)
