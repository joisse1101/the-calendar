# Device access design

## Current design

This section says how the web page decides what a device may see, with the reasons. For what a visitor sees, see the [overview](overview.md). For the cookie, the codes and the server's refusals, see the [calendar server design](../calendar-server/design.md#device-check).

### A provider gates the whole app

`web/src/session/SessionProvider.tsx` sits above the app, asks `POST /api/device/session` for the device's state and renders the app only when the answer is registered. A waiting or blocked device gets a screen from `web/src/session/GateScreens.tsx` instead. The app is left unmounted rather than hidden because its reads would be refused, and each refusal would start another state request until the rate limit was reached. The server's check is what protects the data; the screens only tell the person what is happening.

A registered device reads its name and that name's id, its admin right and the list of names through `useSession` in `web/src/session/SessionContext.ts`.

### One state request at a time

The provider starts no second state request while one is waiting. Two requests from a browser that has no cookie yet would make two waiting devices, and the screen could show the code of the one the browser then forgets. React's strict mode runs effects twice in development, so this happens without the guard. It also means an older answer can never overtake a newer one.

A caller of `refresh` from `useSession` has changed something, so when a request is already waiting, the provider sends one more after it. The waiting one may answer with the state from before the change. A refused request is treated the same way, because it too is news of a change.

### When it asks

A waiting or blocked device asks every 5 seconds, which is 12 requests a minute against a limit of 120. A registered device does not poll. Instead the API client in `web/src/api/client.ts` reports every answer that says the device is unregistered or blocked, or has lost the admin right, and the provider asks again. Any number of refusals that arrive while a state request is waiting lead to one more request after it, so a burst costs at most two. The state request itself is never refused, so this cannot loop. So an open calendar notices a disabled or removed device on its next request, with no traffic while nothing changes.

A state request that fails leaves the screen or the calendar as it is. Only before the first answer does the page say that it cannot reach the server, or that there were too many requests, and it then waits for the person to press Retry.

### The welcome message

"Registered as ..." shows for 2 seconds, and only when a device that was showing its code becomes registered. An ordinary load, and a blocked device that is enabled again, open the calendar at once.

### Badge colours follow the names

The registered answer gives `nameId`, the id of the device's own name, and every name with its id and disabled flag, in id order. Events say who they are for by those ids, and the disabled flag tells a disabled name from an unknown one. Each name also carries its stored colour, one of twelve or none, which the person picks in Settings. `web/src/lib/people.ts` looks a badge's colour up from that list, by the name's text or its id, and a name that is not listed or has no colour gets the neutral colour. The list is as fresh as the last state answer. The admin page asks for the state each time it reads its names, so a name added there shows at once. On the calendar, a name added from another device has the neutral colour until the page is loaded again. See the [Settings design](../settings/design.md#colour-is-a-class-and-a-token).

### The session can be replaced

Besides `refresh`, `useSession` gives `update(state)`, which sets the registered state from an answer the page already holds. Settings uses it with the answer of `PATCH /api/me`, so a new name or colour shows everywhere at once without a second request. See the [Settings design](../settings/design.md#the-session-is-replaced-from-the-answer).

### A removed device

Removing a device keeps its row, marked as removed, so that the logs can still name it. It can never get back in, and its browser is given a new identity and a code like any new one, so the page needs no state of its own for it. See the [calendar server design](../calendar-server/design.md#a-removed-device-keeps-its-row) for how the server does this.

## Checked and unchecked

Checked by the tests in `web/src/session/`, `web/src/api/` and `web/src/lib/`. The fake server in `web/src/api/mockServer.ts` follows the real server's refusals, and no test runs the page against the real one. Unchecked: the cookie in a real browser.
