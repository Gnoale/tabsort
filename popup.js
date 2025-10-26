document.addEventListener("DOMContentLoaded", () => {
  const sortButton = document.getElementById("sortButton");

  if (sortButton) {
    sortButton.addEventListener("click", () => {
      // Execute the tab sorting
      browser.tabs.query({ currentWindow: true }, (tabs) => {
        if (browser.runtime.lastError) {
          console.error(browser.runtime.lastError);
          return;
        }

        if (tabs.length <= 1) {
          alert("You need at least 2 tabs to sort!");
          return;
        }

        // Send message to background script to sort tabs
        browser.runtime.sendMessage({ action: "sortTabs" }, () => {
          if (browser.runtime.lastError) {
            console.error(browser.runtime.lastError);
          }
        });

        // Close the popup
        window.close();
      });
    });
  }
});
