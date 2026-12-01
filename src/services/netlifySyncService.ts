import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_APP_CONFIG, NETLIFY_PROJECT_URL, SCHOOL_ID, type AppConfig } from '../types';

export interface NetlifySyncResult {
  syncedToFirestore: boolean;
  webhookTriggered: boolean;
  projectUrl: string;
  syncedAtIso: string;
}

export function isValidNetlifyBuildHookUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https:\/\/api\.netlify\.com\/build_hooks\/[a-zA-Z0-9_-]{8,120}$/.test(trimmed);
}

export function isValidNetlifyProjectUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https:\/\/[^\s]{1,292}$/.test(trimmed);
}

/**
 * Triggers a Netlify Build Hook if configured by the Admin.
 * Falls back to no-cors when browser blocks preflight response headers so the POST still executes.
 */
export async function triggerNetlifyWebhook(params: {
  buildHookUrl: string;
  eventSummary: string;
  projectUrl: string;
}): Promise<boolean> {
  const hook = params.buildHookUrl.trim();
  if (!isValidNetlifyBuildHookUrl(hook)) return false;

  const payload = JSON.stringify({
    trigger_title: `SI-NYIUR: ${params.eventSummary.slice(0, 100)}`,
    project_url: params.projectUrl || NETLIFY_PROJECT_URL,
  });

  try {
    const res = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    return res.ok || res.type === 'opaque';
  } catch {
    try {
      await fetch(hook, {
        method: 'POST',
        mode: 'no-cors',
        body: payload,
      });
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Keeps the Netlify deployment connected by:
 * 1) Recording the menu/config update version + event in shared Cloud Firestore (`app_config/main`)
 *    so the connected Netlify app updates live via real-time `onSnapshot`.
 * 2) Triggering the configured Netlify Build Hook for `bejewelled-lolly-26dbdc` when enabled.
 */
export async function syncMenuChangeToNetlify(params: {
  config: AppConfig;
  hasExistingAppConfig: boolean;
  eventSummary: string;
  uid: string;
  bumpReloadToken?: boolean;
}): Promise<NetlifySyncResult> {
  const { config, hasExistingAppConfig, eventSummary, uid, bumpReloadToken = false } = params;
  const projectUrl =
    isValidNetlifyProjectUrl(config.netlifyProjectUrl)
      ? config.netlifyProjectUrl.trim()
      : NETLIFY_PROJECT_URL;
  const buildHookUrl = isValidNetlifyBuildHookUrl(config.netlifyBuildHookUrl)
    ? config.netlifyBuildHookUrl.trim()
    : '';
  const syncedAtIso = new Date().toISOString();
  const safeEvent = eventSummary.trim().slice(0, 120) || 'Perubahan menu aplikasi';

  let webhookTriggered = false;
  if (config.autoSyncNetlify && buildHookUrl) {
    webhookTriggered = await triggerNetlifyWebhook({
      buildHookUrl,
      eventSummary: safeEvent,
      projectUrl,
    });
  }

  const nextVersion = Math.min(1000000, Math.max(1, Math.floor((config.configVersion || 0) + 1)));
  const nextReloadToken = bumpReloadToken
    ? Math.min(10000000000000, Date.now())
    : Math.max(0, Math.min(10000000000000, Math.floor(config.forceReloadToken || 0)));

  const ref = doc(db, 'app_config', 'main');
  const payload = {
    schoolId: SCHOOL_ID,
    appName: (config.appName || DEFAULT_APP_CONFIG.appName).trim().slice(0, 80),
    homeLabel: (config.homeLabel || DEFAULT_APP_CONFIG.homeLabel).trim().slice(0, 50),
    settingsLabel: (config.settingsLabel || DEFAULT_APP_CONFIG.settingsLabel).trim().slice(0, 60),
    rombelLabel: (config.rombelLabel || DEFAULT_APP_CONFIG.rombelLabel).trim().slice(0, 50),
    dailyLabel: (config.dailyLabel || DEFAULT_APP_CONFIG.dailyLabel).trim().slice(0, 50),
    recapLabel: (config.recapLabel || DEFAULT_APP_CONFIG.recapLabel).trim().slice(0, 50),
    studentsLabel: (config.studentsLabel || DEFAULT_APP_CONFIG.studentsLabel).trim().slice(0, 50),
    showVisiMisi: Boolean(config.showVisiMisi),
    showDeveloperBanner: Boolean(config.showDeveloperBanner),
    showLiveClock: Boolean(config.showLiveClock),
    announcementText: (config.announcementText || '').trim().slice(0, 300),
    configVersion: nextVersion,
    forceReloadToken: nextReloadToken,
    netlifyProjectUrl: projectUrl.slice(0, 300),
    netlifyBuildHookUrl: buildHookUrl.slice(0, 300),
    autoSyncNetlify: Boolean(config.autoSyncNetlify),
    lastNetlifySyncAt: syncedAtIso.slice(0, 40),
    lastNetlifySyncEvent: safeEvent,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (hasExistingAppConfig) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return {
      syncedToFirestore: true,
      webhookTriggered,
      projectUrl,
      syncedAtIso,
    };
  } catch (err) {
    console.warn('Sinkronisasi app_config Netlify tertunda:', err);
    return {
      syncedToFirestore: false,
      webhookTriggered,
      projectUrl,
      syncedAtIso,
    };
  }
}
