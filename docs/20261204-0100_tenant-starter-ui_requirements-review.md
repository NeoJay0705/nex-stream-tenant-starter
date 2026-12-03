# Tenant starter UI — Requirements review round 1 (evaluation)

Reviewed file: `docs/20261203-2340_tenant-starter-ui_requirements.md` (frozen snapshot, sha256 `10d7c32d…248c3d`). Reviewer: `review-agent-fable`, read-only. Verdict: ready after fixes (high 1, medium 8, low 5).
Evidence re-checked by the main agent: S1 design D4, §4.1, §4.4, §11 (`nex-stream`); overview R3.4, R12.4; no `/dev/kvm` on this machine.

| ID | Finding (short) | Decision | Proposed fix |
|---|---|---|---|
| R1 (high) | Changing quality mode changes the Server URL on the next broadcast; the old URL is denied | Accept | Quality change applies to the next broadcast; the UI warns the streamer to update the Server URL in the encoder |
| R2 | No KVM: Android emulator not usable here | Accept | Cause checked: the CPU (Ryzen 7 3700X) supports AMD-V, but `svm` is missing from the CPU flags and `kvm_amd` is not loaded, which indicates SVM is disabled in the BIOS (fixable). User enables SVM Mode in the BIOS; the main agent installs Flutter SDK, JDK and Android SDK + emulator in the user home (no sudo). Android is verified on the emulator. Fallback: physical device over adb |
| R3 | "Account without a channel" state undefined | Accept | Unverified and operator accounts have no channel; `/@handle` without a channel → not found; a failed channel creation is retried by the backend and the dashboard shows "preparing" |
| R4 | Effects of disable / suspend undefined, no unsuspend | Accept | Disabled channel: dashboard shows "disabled by operator", publishing denied, channel page shows unavailable; enable reverses. Suspended account: login refused and sessions ended, channel disabled; unsuspend reverses both |
| R5 | "End broadcast" does not stop an auto-reconnecting encoder | Accept | Creator "End broadcast" ends it and tells the streamer to stop the encoder (a reconnect starts a new broadcast). Operator uses "disable" only; the separate operator "end broadcast" is removed |
| R6 | Live-state freshness undefined; SaaS rate limit 10/s | Accept | Live state shown within 10 s of a change; the backend, not each client, reads the SaaS |
| R7 | Store UGC rules (report, block, terms) | Accept (user agreed) | Store submission out of scope for iteration 1; report/block/terms required before submission. Account deletion kept |
| R8 | Handle rules undefined | Accept | Handle set at sign-up, unique (case-insensitive), `a–z 0–9 _`, 3–20 chars, not changeable in iteration 1 |
| R9 | Delete account missing from screens and cases | Accept | Settings has "Delete account" (web + Flutter); while live the broadcast ends; unverified accounts have no channel to delete |
| R10 | Featured rule undefined | Accept the gap, reject removal | Featured = live channel with the most current viewers; hidden when nobody is live. Kept for C5 (premium, desirable) |
| R11 | Search in wireframe and operator row vs C15 | Accept | Remove `[Search]` from the home wireframe; C15 is public search only; operator keeps "find by handle or email" (needed to act on a specific user) |
| R12 | Quality mode in two places; viewer count missing on cards; no defaults | Accept | Quality mode only in Channel settings; viewer count on cards; default title "<display name>'s live", default cover generated |
| R13 | S1 design is DRAFT, not "fixed" | Accept | F4: "S1 has a draft API design" |
| R14 | Codec rule and non-prod `abr` limit | Accept | Setup guide states H.264 + AAC for "original only"; non-prod `abr` may be unavailable (SaaS R12.4) |
| U1 | Avatar upload unnecessary | Accept | Generated avatar (initials); no avatar upload in iteration 1 |
| U2 | Handle editing unnecessary | Accept | Covered by R8 |
| U3 | Featured and muted preview unnecessary | Reject | Serves C5 |
| U4 | Separate broadcast history unnecessary | Accept | Merge into the dashboard "Recent broadcasts" list |
| U5 | Operator search unnecessary | Reject | See R11 |

Open for the user: the BIOS step for R2, and confirmation of the user-visible changes R4, R5, R8, U1, U4.
Applied to the requirements file in round 5 as P7–P15 (pending user confirmation). The design and tasks files created outside this session were deleted on user instruction.
