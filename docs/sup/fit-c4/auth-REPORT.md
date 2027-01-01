# Lane auth (FIT-INV-AUTH) report

- File: `src/auth-states.test.tsx` (only new file; no source/config edits).
- `npx vitest run src/auth-states.test.tsx`: 1 file passed, 15 tests passed.
- `npx tsc -p tsconfig.app.json --noEmit`: exit 0, clean.
- Todos/bugs: none.

| Screen | States proven |
|---|---|
| AuthForm | register/login/forgot switch; busy disables submit while signIn pending; signIn reject error alert (wrong password); success calls onDone; offline/network failure error keeps form; forgot mail:true reset-link text; forgot mail:false not-set-up text |
| AccountLink | verify working -> success + action link; verify error state; reset-password error alert; reset success adopts session + notifies; password mismatch blocked before API |
| DeleteAccount | confirmation fields required before delete; API failure error alert; signed-in success confirmation text; signed-out API delete success confirmation text |
