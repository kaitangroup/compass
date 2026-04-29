// MSAL Browser PKCE flow for Microsoft Graph
// Dynamically imported so the MSAL library (which references sessionStorage internally)
// is excluded from the main bundle and only loaded when the user clicks Connect.
import { apiRequest } from "./queryClient";

const SCOPES = ["User.Read", "Calendars.ReadWrite", "offline_access"];

let msalInstance: any = null;
let initPromise: Promise<any> | null = null;

async function getInstance(clientId: string): Promise<any> {
  if (msalInstance && msalInstance?.config?.auth?.clientId === clientId) {
    return msalInstance;
  }
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const mod = await import("@azure/msal-browser");
    const inst = new mod.PublicClientApplication({
      auth: {
        clientId,
        authority: "https://login.microsoftonline.com/common",
        redirectUri: window.location.origin + window.location.pathname,
      },
      cache: { cacheLocation: "memoryStorage" as any, storeAuthStateInCookie: false },
    });
    await inst.initialize();
    msalInstance = inst;
    return inst;
  })();
  return initPromise;
}

async function acquireToken(inst: any, account?: any): Promise<any> {
  const accounts = inst.getAllAccounts();
  const acc = account || accounts[0];
  if (acc) {
    try {
      return await inst.acquireTokenSilent({ scopes: SCOPES, account: acc });
    } catch {
      // fall through to popup
    }
  }
  return await inst.acquireTokenPopup({ scopes: SCOPES });
}

export async function connectOutlook(clientId: string): Promise<{ account: string }> {
  if (!clientId) throw new Error("Azure Client ID is not set in Settings.");
  const inst = await getInstance(clientId);
  const result = await acquireToken(inst);
  const account = result.account!;
  await apiRequest("POST", "/api/outlook/connection", {
    accessToken: result.accessToken,
    tokenExpiry: result.expiresOn ? result.expiresOn.toISOString() : null,
    account: account.username,
  });
  try {
    await apiRequest("POST", "/api/outlook/sync", { accessToken: result.accessToken });
  } catch (e) {
    console.warn("Initial Outlook sync failed", e);
  }
  return { account: account.username };
}

export async function syncOutlookNow(clientId: string): Promise<void> {
  const inst = await getInstance(clientId);
  const result = await acquireToken(inst);
  await apiRequest("POST", "/api/outlook/sync", { accessToken: result.accessToken });
}

export async function disconnectOutlook(): Promise<void> {
  await apiRequest("POST", "/api/outlook/disconnect", {});
  if (msalInstance) {
    const accounts = msalInstance.getAllAccounts();
    for (const a of accounts) {
      try { await msalInstance.clearCache({ account: a }); } catch {}
    }
  }
}
