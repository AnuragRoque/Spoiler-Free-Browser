/* Spoiler Free – service worker: context menu, shortcuts and badge count. */
importScripts('shared.js');
const SF = self.SpoilerFree;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'sf-add', title: 'Hide spoilers mentioning “%s”', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'sf-site', title: 'Pause / resume Spoiler Free on this site', contexts: ['page'] });
  });
  chrome.action.setBadgeBackgroundColor({ color: '#E23636' });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  const s = await SF.getSettings();
  if (info.menuItemId === 'sf-add') {
    const term = (info.selectionText || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (term && !s.customTerms.some(t => t.toLowerCase() === term.toLowerCase())) {
      await SF.save({ customTerms: [...s.customTerms, term] });
    }
  } else if (info.menuItemId === 'sf-site' && info.pageUrl) {
    const host = SF.cleanHost(new URL(info.pageUrl).hostname);
    if (!host) return;
    const list = s.disabledSites.filter(d => SF.cleanHost(d) !== host);
    await SF.save({ disabledSites: list.length === s.disabledSites.length ? [...list, host] : list });
  }
});

const THUMB_CYCLE = ['off', 'matched', 'all'];
chrome.commands.onCommand.addListener(async (cmd) => {
  const s = await SF.getSettings();
  if (cmd === 'toggle-enabled') await SF.save({ enabled: !s.enabled });
  if (cmd === 'cycle-thumbnails') {
    await SF.save({ thumbMode: THUMB_CYCLE[(THUMB_CYCLE.indexOf(s.thumbMode) + 1) % THUMB_CYCLE.length] });
  }
});

/* Badge: each frame reports its own count; the badge shows the tab total. */
const counts = new Map();   // tabId -> Map(frameId -> count)

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== 'sf:count' || !sender.tab) return;
  const tabId = sender.tab.id;
  if (!counts.has(tabId)) counts.set(tabId, new Map());
  counts.get(tabId).set(sender.frameId, msg.count);
  updateBadge(tabId);
});

async function updateBadge(tabId) {
  const s = await SF.getSettings();
  let total = 0;
  counts.get(tabId)?.forEach(n => { total += n; });
  const text = !s.showBadge || !total ? '' : total > 999 ? '999+' : String(total);
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
}

chrome.tabs.onRemoved.addListener(tabId => counts.delete(tabId));
chrome.tabs.onUpdated.addListener((tabId, info) => { if (info.status === 'loading') counts.delete(tabId); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.showBadge) counts.forEach((_, tabId) => updateBadge(tabId));
});
