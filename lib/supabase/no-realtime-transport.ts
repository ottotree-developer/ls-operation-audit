/**
 * This app never uses Supabase Realtime (no `.channel()` subscriptions —
 * sync is a polling pull/push, not a live socket). The realtime-js client is
 * still constructed eagerly by every `createClient()` call though, and on
 * Node <22 (no global `WebSocket`) that constructor throws immediately
 * unless a `transport` is supplied, even though it's never connected. This
 * stub only needs to satisfy that nullish check — it's never instantiated.
 */
export class NoopRealtimeTransport {}
