// Clicking the toolbar icon opens the dashboard in a new tab.
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: "https://drift-new-tab.lovable.app/" });
});
