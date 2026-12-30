/* Автокорректор — фоновый service worker.
 * Показывает на значке «OFF», когда расширение выключено. */

function refreshBadge() {
  try {
    chrome.storage.sync.get({ enabled: true }, function (s) {
      var on = !!(s && s.enabled);
      try {
        chrome.action.setBadgeBackgroundColor({ color: '#5f6368' });
        if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#ffffff' });
        chrome.action.setBadgeText({ text: on ? '' : 'OFF' });
      } catch (e) {
        /* в старых версиях браузера API может отсутствовать — не критично */
      }
    });
  } catch (e) {}
}

chrome.runtime.onInstalled.addListener(refreshBadge);
chrome.runtime.onStartup.addListener(refreshBadge);
chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'sync' || area === 'local') refreshBadge();
});

refreshBadge();
