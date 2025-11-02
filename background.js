// 定数を別途定義
const DEFAULT_BUTTONS = [
    {
      id: 'amazon',
      name: 'Amazon',
      urlPrefix: 'https://www.amazon.com/dp/',
      urlSuffix: '',
      icon: '🛒'  // アイコン追加
    },
    {
      id: 'keepa',
      name: 'Keepa',
      urlPrefix: 'https://keepa.com/#!product/1-',
      urlSuffix: '',
      icon: '📊'  // アイコン追加
    }
  ];
  
  // 初期化処理を関数化
  async function initializeStorage() {
    try {
      const result = await chrome.storage.sync.get('buttons');
      if (!result.buttons) {
        await chrome.storage.sync.set({ buttons: DEFAULT_BUTTONS });
      }
    } catch (error) {
      console.error('初期設定の保存に失敗しました:', error);
    }
  }
  
  // インストール時の処理
  chrome.runtime.onInstalled.addListener(() => {
    initializeStorage();
    setupContextMenu();
    // エラーハンドリングの適切な設定
    chrome.runtime.onError?.addListener((error) => {
      console.error('拡張機能で予期しないエラーが発生しました:', error);
    });
  });
  
  // メッセージハンドラーを改善
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'getButtons':
        handleGetButtons(sendResponse);
        break;
      case 'error':
        handleError(message, sender);
        break;
      case 'asinHistoryUpdated':
        updateHistoryContextMenu();
        break;
    }
    return true;
  });
  
  // ボタン取得処理
  async function handleGetButtons(sendResponse) {
    try {
      const result = await chrome.storage.sync.get('buttons');
      sendResponse({ buttons: result.buttons || DEFAULT_BUTTONS });
    } catch (error) {
      console.error('ボタン設定の取得に失敗しました:', error);
      sendResponse({ error: 'ボタン設定の取得に失敗しました' });
    }
  }
  
  // エラー処理の改善
  async function handleError(message, sender) {
    console.error('拡張機能エラー:', message.error);
    if (sender?.tab?.id) {
      try {
        await chrome.tabs.sendMessage(sender.tab.id, {
          type: 'extensionError',
          error: message.error
        });
      } catch (error) {
        console.error('エラー通知の送信に失敗しました:', error);
      }
    }
  }
  
  // コンテキストメニュー設定
function setupContextMenu() {
  chrome.contextMenus.create({
  id: "copyAsin",
  title: "ASINをコピー",
  contexts: ["page", "selection"]
  });
  
  chrome.contextMenus.create({
  id: "getChildAsins",
  title: "子ASINを取得",
  contexts: ["page"],
    documentUrlPatterns: ["*://*.amazon.co.jp/*", "*://*.amazon.com/*"]
  });
  
  chrome.contextMenus.create({
    id: "asinHistory",
    title: "ASIN履歴",
    contexts: ["page"]
  });
  
  // 履歴サブメニューは動的に生成
  updateHistoryContextMenu();
}
  
  // 履歴コンテキストメニュー更新
  async function updateHistoryContextMenu() {
    try {
      // 既存の履歴メニューをクリア
      const historyItems = await chrome.contextMenus.getAll ? chrome.contextMenus.getAll() : [];
      for (const item of historyItems) {
        if (item.parentId === "asinHistory") {
          try {
            await chrome.contextMenus.remove(item.id);
          } catch (removeError) {
            console.error('メニュー削除エラー:', removeError);
          }
        }
      }
      
      // 履歴から新しいメニューを生成
      const result = await chrome.storage.local.get('asinHistory');
      const history = result.asinHistory || [];
      
      for (let i = 0; i < history.length; i++) {
        const asin = history[i];
        chrome.contextMenus.create({
          id: `history_${asin}`,
          parentId: "asinHistory",
          title: asin,
          contexts: ["page"]
        });
      }
    } catch (error) {
      console.error('コンテキストメニュー更新エラー:', error);
    }
  }
  
  // クリックイベント処理
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "copyAsin") {
  chrome.tabs.sendMessage(tab.id, { type: "copyCurrentAsin" });
  } else if (info.menuItemId === "getChildAsins") {
  chrome.tabs.sendMessage(tab.id, { type: "getChildAsins" });
  } else if (info.menuItemId.startsWith("history_")) {
  const asin = info.menuItemId.replace("history_", "");
  chrome.tabs.sendMessage(tab.id, { 
    type: "copySpecificAsin", 
      asin: asin 
    });
  }
});
  
  // 履歴更新イベントのリスナー
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.asinHistory) {
      updateHistoryContextMenu();
    }
  });