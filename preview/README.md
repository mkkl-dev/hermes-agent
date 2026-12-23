# Client preview mock

`preview-mock.js` is sample-data scaffolding for the Vercel client preview
(hermes-client-preview). The root `vercel.json` copies it into the built
webapp and injects it before the app bundle, so the full dashboard UI renders
and is clickable without a Hermes gateway: it intercepts same-origin
`/api` + `/auth` fetches and the gateway WebSocket and answers with obviously
sample data (chats, agents, routines, settings).

It is not part of the real client. To get the real sign-in flow back, remove
the script injection (and this folder + the root `vercel.json` build shim).
