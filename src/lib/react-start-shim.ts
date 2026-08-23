// Extension build replaces "@tanstack/react-start" with this shim: there is no
// server, so the "server functions" are already plain async functions.
export const useServerFn = <T>(fn: T): T => fn;
