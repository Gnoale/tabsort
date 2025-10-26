/**
 * TabSort Extension
 * Sorts opened browser tabs alphabetically by title or URL
 */

// this is executed for all pages when this file is configured as "content script"

//document.body.textContent = "";
//
//let header = document.createElement("h1");
//header.textContent = "This page has been eaten";
//document.body.appendChild(header);

browser.contextMenus.create({
  id: "eat-page",
  title: "Eat this page",
});

function messageTab(tabs) {
  browser.tabs.sendMessage(tabs[0].id, {
    replacement: "Message from the extension !",
  });
}

function onExecuted(result) {
  let querying = browser.tabs.query({
    active: true,
    currentWindow: true,
  });
  querying.then(messageTab);
}

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "eat-page") {
    let executing = browser.tabs.executeScript({
      file: "page-eater.js",
    });
    executing.then(onExecuted);
  }
});

// -----------------------------

class TabSorter {
  constructor() {
    this.init();
  }

  init() {
    // Listen for messages from popup
    browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === "sortTabs") {
        this.sortTabs()
          .then(() => {
            sendResponse({ success: true });
          })
          .catch((error) => {
            sendResponse({ success: false, error: error.message });
          });
        //return true; // Keep the message channel open for async response
      }
    });

    // Listen for keyboard shortcut
    browser.commands &&
      browser.commands.onCommand.addListener((command) => {
        if (command === "sort-tabs") {
          this.sortTabs();
        }
      });
  }

  /**
   * Sort all tabs in the current window alphabetically by title
   */
  async sortTabs() {
    try {
      // Get all tabs in the current window
      const tabs = await this.getTabs();

      if (tabs.length <= 1) {
        this.showNotification("Not enough tabs to sort!");
        return;
      }

      const otherTabs = [];
      const toSort = [];

      // track index at which start re ordering
      let start = 0;

      for (let i = 0; i < tabs.length; i++) {
        // do not touch pinned tabs
        if (tabs[i].pinned) {
          start++;
          continue;
        }
        // if no hostname - append at the end
        let parsed = new URL(tabs[i].url);
        if (parsed.hostname === "") {
          otherTabs.push(tabs[i]);
        } else {
          toSort.push(tabs[i]);
        }
      }

      function parseHostname(hostname) {
        // hostname must be at lease 2 parts (domain.tld)
        let parts = hostname.split(".");
        return parts[parts.length - 2];
      }

      // Sort tabs
      const sortedTabs = toSort.sort((a, b) => {
        // compare domain name
        const leftUrl = new URL(a.url);
        const rightUrl = new URL(b.url);

        const left = parseHostname(leftUrl.hostname);
        const right = parseHostname(rightUrl.hostname);

        return left.localeCompare(right);
      });

      console.log(sortedTabs);

      for (let i = 0; i < otherTabs.length; i++) {
        sortedTabs.push(otherTabs[i]);
      }

      // Reorder the tabs based on sorted order
      await this.reorderTabs(sortedTabs, start);
    } catch (error) {
      console.error("Error sorting tabs:", error);
    }
  }

  /**
   * Get all tabs in the current window
   * @returns {Promise<Array>} Promise that resolves to array of tabs
   */
  getTabs() {
    return new Promise((resolve, reject) => {
      browser.tabs.query({ currentWindow: true }, (tabs) => {
        if (browser.runtime.lastError) {
          reject(browser.runtime.lastError);
        } else {
          // Filter out any tabs that don't have a valid ID
          const validTabs = tabs.filter((tab) => tab.id !== undefined);
          resolve(validTabs);
        }
      });
    });
  }

  /**
   * Reorder tabs according to the provided order
   * @param {Array} orderedTabs - Array of tabs in desired order
   * @returns {Promise} Promise that resolves when all tabs are reordered
   */
  reorderTabs(orderedTabs, start) {
    return new Promise(async (resolve, reject) => {
      console.log(start, orderedTabs[start]);
      try {
        // Update each tab to its new position
        for (let i = 0; i < orderedTabs.length; i++) {
          const tab = orderedTabs[i];
          await this.moveTab(tab.id, start);
          start++;
        }
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Move a tab to a specific index
   * @param {number} tabId - ID of the tab to move
   * @param {number} newIndex - New position for the tab
   * @returns {Promise} Promise that resolves when tab is moved
   */
  moveTab(tabId, newIndex) {
    return new Promise((resolve, reject) => {
      browser.tabs.move(tabId, { index: newIndex }, (tab) => {
        if (browser.runtime.lastError) {
          reject(browser.runtime.lastError);
        } else {
          resolve(tab);
        }
      });
    });
  }
}

// Initialize the TabSorter when the extension loads
document.addEventListener("DOMContentLoaded", () => {
  new TabSorter();
});
