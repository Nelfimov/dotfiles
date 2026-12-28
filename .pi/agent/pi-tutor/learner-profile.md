# Learner Profile

## Snapshot
- Learner ID: default
- Current level: beginner
- Preferred stack/topic: Linux, DevOps
- Project-based learning: no
- Attempt-first: yes
- Hints before full solutions: yes
- Concise explanations: yes
- Reflection checkpoints: yes
- Created at: 2026-12-25T16:36:54Z
- Updated at: 2026-12-25T16:36:54Z

## Learning goals
- Learn Linux fundamentals
- Learn DevOps concepts and tooling

## Primary topics
- Linux
- DevOps

## Strengths
- Hands-on on a real machine; verifies claims with commands

## Sticking points
- Treated `..` from /home/nikita as jumping straight to `/` (needed `../../`)
- Perm triple order: thought first group = everyone; correct order is owner → group → others (resolved after hint; confirmed via hands-on test: owner without x can't cd)

## Notes
- Preferred help style: no hints at first; give hints only after a few attempts
- Environment: Raspberry Pi with NixOS — used for hands-on practice
- Progress: FHS overview done; NixOS layout quirk discovered themselves; PATH exploration done; absolute vs relative paths, . and .. done (solved ../home/nikita quiz correctly). Permissions done: decoded ls -l triples, ran owner-without-x cd experiment, set 644 correctly. Module "Linux filesystem" complete. Started processes topic: knows PID, found own shell via echo $$ + ps aux | grep; knows kill takes PID, SIGTERM vs SIGKILL intuition confirmed; load average understood. Created a real zombie via perl fork without wait (STAT Z, <defunct>); kill on zombie = silent no-op (already dead); killing parent reaps it via PID 1. Processes module complete; next: users/groups/sudo or systemctl