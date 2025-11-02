// グローバル変数の定義
let buttonPanel = null;
let asinDisplay = null;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };

// 現在表示しているASINを保持する変数
let currentAsin = null;

// ASIN履歴管理
const MAX_HISTORY_ITEMS = 10;
let asinHistory = [];

// 定数の定義
const CONSTANTS = {
  PANEL_HIDE_DELAY: 300,
  NOTIFICATION_DURATION: 2000,
  MIN_SELECTION_LENGTH: 1
};

// デバウンス関数
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// ブラウザ機能の可用性チェック
function checkBrowserFeatures() {
  const features = {
    clipboardAPI: navigator.clipboard !== undefined,
    storageAPI: chrome.storage !== undefined,
    mutationObserver: typeof MutationObserver === 'function'
  };
  
  // 機能がない場合のフォールバック設定
  if (!features.clipboardAPI) {
    // クリップボードAPIがない場合は古い方法を使用
    window.copyToClipboard = function(text) {
      const textarea = document.createElement('textarea');
      textarea.textContent = text;
      textarea.style.position = 'fixed';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        return document.execCommand('copy');
      } catch (err) {
        console.error('クリップボードコピーに失敗しました:', err);
        return false;
      } finally {
        document.body.removeChild(textarea);
      }
    };
  }
  
  return features;
}

// 初期化時に機能チェック
const browserFeatures = checkBrowserFeatures();

// ASIN検出関数の強化
function detectAsin() {
  let asin = null;

  // 1. URLからの検出 (複数のAmazonドメインに対応)
  const urlMatch = window.location.href.match(/\/(?:dp|gp\/product|exec\/obidos\/asin)\/([A-Z0-9]{10})(?:\/|\?|$)/i);
  if (urlMatch) {
    asin = urlMatch[1];
  }

  // 2. data-asin属性からの検出 (複数の要素をチェック)
  if (!asin) {
    const dataAsinElements = document.querySelectorAll('[data-asin]');
    for (const element of dataAsinElements) {
      const potentialAsin = element.getAttribute('data-asin');
      if (potentialAsin && /^[A-Z0-9]{10}$/i.test(potentialAsin)) {
        asin = potentialAsin;
        break;
      }
    }
  }

  // 3. ページ内の他のASIN形式のテキストノードの検出（オプション）
  if (!asin) {
    try {
      const textNodes = document.evaluate(
        "//text()[contains(., 'ASIN:')]", document, null, 
        XPathResult.UNORDERED_NODE_SNAPSHOT_TYPE, null
      );
      
      for (let i = 0; i < textNodes.snapshotLength; i++) {
        const text = textNodes.snapshotItem(i).textContent;
        const match = text.match(/ASIN:\s*([A-Z0-9]{10})/i);
        if (match) {
          asin = match[1];
          break;
        }
      }
    } catch (e) {
      console.error('XPath検索に失敗しました:', e);
    }
  }

  if (asin && /^[A-Z0-9]{10}$/i.test(asin)) {
    return asin.toUpperCase();
  }

  return null;
}

// 通知表示関数
function showNotification(message, isError = false) {
  const notification = document.createElement('div');
  notification.className = `copy-notification ${isError ? 'error' : ''}`;
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => notification.classList.add('show'), 10);
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, CONSTANTS.NOTIFICATION_DURATION);
}

// クリップボードコピー関数
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showNotification('コピーしました！');
    return true;
  } catch (err) {
    console.error('クリップボードへのコピーに失敗しました:', err);
    showNotification('コピーに失敗しました。', true);
    return false;
  }
}

// ASINをローカルストレージから読み込む
async function loadAsinHistory() {
  try {
    const result = await chrome.storage.local.get('asinHistory');
    asinHistory = result.asinHistory || [];
  } catch (error) {
    console.error('ASIN履歴の読み込みに失敗しました:', error);
  }
}

// 現在のASINを履歴に追加
async function addToAsinHistory(asin) {
  if (!asin || asinHistory.includes(asin)) return;
  
  asinHistory.unshift(asin);
  if (asinHistory.length > MAX_HISTORY_ITEMS) {
    asinHistory = asinHistory.slice(0, MAX_HISTORY_ITEMS);
  }
  
  try {
    await chrome.storage.local.set({ asinHistory });
    // 背景スクリプトに履歴更新を通知
    chrome.runtime.sendMessage({ type: 'asinHistoryUpdated' });
  } catch (error) {
    console.error('ASIN履歴の保存に失敗しました:', error);
  }
}

/**
 * ボタン（実態は <a> リンク）作成関数
 *   - 通常クリック：新規タブ(フォアグラウンド)
 *   - Ctrl(Command)+クリック：新規タブ(バックグラウンド)
 * これはブラウザの標準動作に委ねることで実現します
 */
function createButton(config, asin) {
  // <a> タグを作り、標準のリンク挙動を利用する
  const link = document.createElement('a');
  link.className = 'asin-button';
  
  // クリック部分の見た目（アイコン + テキスト）
  link.innerHTML = `
    <span class="button-icon">${config.icon || ''}</span>
    <span class="button-text">${config.name}</span>
  `;
  
  // href と target を設定
  link.href = `${config.urlPrefix}${encodeURIComponent(asin)}${config.urlSuffix || ''}`;
  link.target = '_blank'; // 常に新規タブを開く
  
  // クリック時にASINをクリップボードへコピー（リンク自体の挙動はブラウザが担当）
  link.addEventListener('click', async () => {
    try {
      await copyToClipboard(asin);
    } catch (err) {
      console.error('ボタン処理エラー:', err);
      showNotification('エラーが発生しました。', true);
    }
  });

  return link;
}

// パネルのボタン更新関数
function updatePanelButtons(asin) {
  if (!buttonPanel) return;

  // ストレージからボタン設定とテーマ設定を取得
  chrome.storage.sync.get(['buttons', 'buttonStyles', 'asinDisplaySettings'], (data) => {
    buttonPanel.innerHTML = '';
    
    // テーマを適用
    const theme = data.asinDisplaySettings?.theme || 'classic';
    applyThemeToButtonPanel(buttonPanel, theme);
    
    // カスタムボタンの設定を適用（設定がない場合はデフォルト値を使用）
    const buttons = data.buttons?.length > 0 ? data.buttons : [
      {
        name: 'Amazon',
        urlPrefix: 'https://www.amazon.co.jp/dp/',
        urlSuffix: '?th=1&psc=1',
        icon: '🛒'
      },
      {
        name: 'Keepa',
        urlPrefix: 'https://keepa.com/#!product/1-',
        urlSuffix: '',
        icon: '📈'
      }
    ];
    
    // デバッグ用：ボタンの表示順序をログ出力
    console.log('ボタンパネルの表示順序:');
    buttons.forEach((button, index) => {
      console.log(`${index + 1}: ${button.name || '未設定'}`);
    });

    // ボタンスタイルの設定を適用
    const styles = data.buttonStyles || {
      backgroundColor: '#293E47',
      textColor: '#FFFFFF',
      borderRadius: 4,
      buttonSize: 'medium'
    };

    // 各ボタンを生成
    buttons.forEach(config => {
      const link = createButton(config, asin);
      
      // テーマ別のスタイル適用ロジック
      if (theme === 'classic') {
        // Classicテーマ：カスタムスタイル設定を完全に適用
        link.style.backgroundColor = styles.backgroundColor;
        link.style.color = styles.textColor;
        link.style.borderRadius = `${styles.borderRadius}px`;
        
        // アイコンとテキストのカラーも設定
        const iconSpan = link.querySelector('.button-icon');
        const textSpan = link.querySelector('.button-text');
        if (iconSpan) iconSpan.style.color = styles.textColor;
        if (textSpan) textSpan.style.color = styles.textColor;
        
        console.log(`Classicテーマ：カスタムスタイル適用 - 背景色: ${styles.backgroundColor}, 文字色: ${styles.textColor}`);
      } else {
        // その他のテーマ：基本はCSSテーマに委ね、一部要素のみカスタマイズ適用
        
        // 角丸のカスタマイズを適用（テーマの基本形状を尊重しつつ調整）
        if (styles.borderRadius !== 4) { // デフォルト値以外の場合のみ適用
          link.style.borderRadius = `${styles.borderRadius}px`;
        }
        
        console.log(`${theme}テーマ：テーマベース + 一部カスタマイズ適用`);
      }
      
      // サイズの適用（全テーマ共通：ユーザーの設定を尊重）
      switch (styles.buttonSize) {
        case 'small':
          link.style.padding = '6px 10px';
          link.style.fontSize = '12px';
          break;
        case 'large':
          link.style.padding = '10px 16px';
          link.style.fontSize = '16px';
          break;
        default: // medium
          link.style.padding = '8px 12px';
          link.style.fontSize = '14px';
      }
      
      buttonPanel.appendChild(link);
    });
  });
}

// パネル位置更新関数の改善
function updatePanelPosition(x, y) {
  if (!buttonPanel) return;

  const padding = 10;
  const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
  const scrollY = window.pageYOffset || document.documentElement.scrollTop;
  
  // 選択テキストの位置を取得
  const selection = window.getSelection();
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();

  // パネルのサイズを取得（表示後に測定）
  buttonPanel.style.visibility = 'hidden';
  buttonPanel.style.display = 'flex';
  const panelRect = buttonPanel.getBoundingClientRect();
  
  // 画面端に対する位置調整計算
  let posX = rect.left + scrollX;
  let posY = rect.bottom + scrollY + padding;
  
  // 右端チェック - パネルが画面外にならないよう調整
  const viewportWidth = window.innerWidth;
  if (posX + panelRect.width > viewportWidth) {
    posX = viewportWidth - panelRect.width - padding;
  }
  
  // 下端チェック - 下が画面外なら上に表示
  const viewportHeight = window.innerHeight;
  if (posY + panelRect.height > viewportHeight + scrollY) {
    posY = rect.top + scrollY - panelRect.height - padding;
  }

  // 位置を設定して表示
  buttonPanel.style.left = `${posX}px`;
  buttonPanel.style.top = `${posY}px`;
  buttonPanel.style.visibility = 'visible';
}

// ASIN 表示ウィンドウ作成関数
function createAsinDisplay() {
  const display = document.createElement('div');
  display.id = 'asin-display';

  // 最小限の初期スタイル設定（位置とz-indexのみ）
  // デザインに関わるスタイルはCSSとテーマに委ねる
  display.style.position = 'fixed';
  display.style.zIndex = '9998';
  display.style.cursor = 'move';
  display.style.minWidth = '140px';
  display.style.transition = 'all 0.2s ease';

  // ドラッグ開始
  display.addEventListener('mousedown', (e) => {
    // テキスト選択中ならドラッグ開始しない
    if (window.getSelection().toString()) {
      return;
    }
    isDragging = true;
    dragOffset.x = e.clientX - display.offsetLeft;
    dragOffset.y = e.clientY - display.offsetTop;
    display.style.cursor = 'grabbing';
    display.classList.add('dragging');
    
    // ドラッグ終了時に位置を保存
    const saveDragPosition = () => {
      if (isDragging) {
        const rect = display.getBoundingClientRect();
        const newLeft = Math.max(0, rect.left);
        const newTop = Math.max(0, rect.top);
        
        chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
          const settings = data.asinDisplaySettings || { enabled: true, left: 20, top: 60 };
          settings.left = newLeft;
          settings.top = newTop;
          
          chrome.storage.sync.set({ asinDisplaySettings: settings });
        });
      }
    };
    
    // ドラッグ終了イベントを一度だけ登録
    const handleDragEnd = () => {
      saveDragPosition();
      document.removeEventListener('mouseup', handleDragEnd);
    };
    document.addEventListener('mouseup', handleDragEnd);
  });

  document.body.appendChild(display);
  return display;
}

// ASIN表示更新関数
function updateAsinDisplay() {
const asin = detectAsin();
if (!asin) {
if (asinDisplay) {
asinDisplay.style.display = 'none';
}
currentAsin = null;
return;
}

// 既に表示中のASINと同じなら再描画しない
if (asin === currentAsin) {
// ただし、テーマが変更された場合は再適用
  chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
    const settings = data.asinDisplaySettings || { enabled: true, left: 20, top: 60, theme: 'classic' };
    if (asinDisplay) {
      applyThemeToAsinDisplay(asinDisplay, settings.theme || 'classic');
    }
  });
      return;
}

// 新しいASINを履歴に追加
addToAsinHistory(asin);

currentAsin = asin;

// ASIN表示ウィンドウの設定を読み込み
chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
const settings = data.asinDisplaySettings || { enabled: true, left: 20, top: 60, theme: 'classic' };

      console.log('ASINウィンドウのテーマ設定:', settings.theme);

// 非表示設定の場合は表示しない
if (!settings.enabled) {
  if (asinDisplay) {
          asinDisplay.style.display = 'none';
  }
  return;
}

if (!asinDisplay) {
  asinDisplay = createAsinDisplay();
        setupTouchDragSupport();
      }

      // 位置を設定から適用
      asinDisplay.style.left = `${settings.left}px`;
      asinDisplay.style.top = `${settings.top}px`;
      
      // テーマを適用
      const themeToApply = settings.theme || 'classic';
      console.log(`ASINウィンドウにテーマ「${themeToApply}」を適用します`);
      applyThemeToAsinDisplay(asinDisplay, themeToApply);
      console.log('ASINウィンドウのクラス:', asinDisplay.className);

    // Amazonページかどうかをチェック
    const isAmazonPage = /amazon\.(co\.jp|com)/i.test(window.location.hostname);

    asinDisplay.style.display = 'block';
    asinDisplay.innerHTML = `
      <div style="margin-bottom: 8px;">ASIN</div>
      <div id="asin-text" style="font-size: 18px; font-weight: bold; margin-bottom: ${isAmazonPage ? '10px' : '0px'}; cursor: pointer;">${asin}</div>
      ${isAmazonPage ? `
        <button id="child-asin-btn" style="
          width: 100%;
          padding: 6px 8px;
          background-color: #4CAF50;
          color: white;
          border: none;
          border-radius: 4px;
          font-size: 12px;
          cursor: pointer;
          transition: background-color 0.2s;
        " onmouseover="this.style.backgroundColor='#45a049'" onmouseout="this.style.backgroundColor='#4CAF50'">
          子ASIN取得
        </button>
      ` : ''}
    `;

    // ASINテキスト部分をクリックしたらコピー
    const asinText = asinDisplay.querySelector('#asin-text');
    if (asinText) {
      asinText.addEventListener('click', async (e) => {
        if (!isDragging) {
          e.stopPropagation();
          await copyToClipboard(asin);
        }
      });
    }

    // 子ASIN取得ボタンのイベントリスナーを追加（Amazonページのみ）
    if (isAmazonPage) {
      const childAsinBtn = asinDisplay.querySelector('#child-asin-btn');
      if (childAsinBtn) {
        childAsinBtn.addEventListener('click', async (e) => {
          e.stopPropagation(); // ドラッグイベントを防ぐ
          if (window.ASINVariationChecker) {
            await window.ASINVariationChecker.handleContextMenuRequest();
          } else {
            showNotification('子ASIN取得機能が読み込まれていません。', true);
          }
        });
      }
    }
  });
}

// ドラッグ機能のポリフィル（touchデバイス対応）
function setupTouchDragSupport() {
  if (!asinDisplay) return;
  
  asinDisplay.addEventListener('touchstart', (e) => {
    isDragging = true;
    const touch = e.touches[0];
    dragOffset.x = touch.clientX - asinDisplay.offsetLeft;
    dragOffset.y = touch.clientY - asinDisplay.offsetTop;
    asinDisplay.classList.add('dragging');
    e.preventDefault();
  });
  
  document.addEventListener('touchmove', (e) => {
    if (!isDragging || !asinDisplay) return;
    const touch = e.touches[0];
    asinDisplay.style.left = `${touch.clientX - dragOffset.x}px`;
    asinDisplay.style.top = `${touch.clientY - dragOffset.y}px`;
    e.preventDefault();
  });
  
  document.addEventListener('touchend', () => {
    if (isDragging && asinDisplay) {
      isDragging = false;
      asinDisplay.classList.remove('dragging');
    }
  });
}

// パネル初期化関数
function initializePanel() {
  if (!buttonPanel) {
    try {
      buttonPanel = createButtonPanel();
      return true;
    } catch (err) {
      console.error('パネルの初期化に失敗しました:', err);
      return false;
    }
  }
  return true;
}

// ボタンパネル作成関数
function createButtonPanel() {
  const panel = document.createElement('div');
  panel.id = 'asin-button-panel';
  panel.style.display = 'none';
  panel.style.position = 'absolute';
  panel.style.zIndex = '2147483647';
  document.body.appendChild(panel);
  return panel;
}

// イベントリスナー設定関数
function setupEventListeners() {
  // 選択テキストのmouseupイベント（ラグなしでパネル表示）
  document.addEventListener('mouseup', (e) => {
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim() || '';

    if (selectedText.length >= CONSTANTS.MIN_SELECTION_LENGTH) {
      // パネルが未初期化なら生成
      if (!buttonPanel && !initializePanel()) {
        showNotification('パネルの初期化に失敗しました。', true);
        return;
      }

      // 選択されたテキストがASIN形式ならボタンパネルを表示
      if (/^[A-Z0-9]{10}$/i.test(selectedText)) {
        buttonPanel.style.display = 'flex';
        updatePanelPosition(e.pageX, e.pageY);
        updatePanelButtons(selectedText.toUpperCase());
      }
    } else {
      if (buttonPanel) {
        buttonPanel.style.display = 'none';
      }
    }
  });

  // クリック外し時のパネル非表示（パネル自体をクリックした時は非表示にしない）
  document.addEventListener('mousedown', (e) => {
    if (buttonPanel && !buttonPanel.contains(e.target)) {
      buttonPanel.style.display = 'none';
    }
  });

  // ドラッグ中のマウス移動イベント（デバウンス適用）
  document.addEventListener('mousemove', debounce((e) => {
    if (!isDragging || !asinDisplay) return;
    
    // ウィンドウをマウスに追従
    const newX = e.clientX - dragOffset.x;
    const newY = e.clientY - dragOffset.y;
    asinDisplay.style.left = `${newX}px`;
    asinDisplay.style.top = `${newY}px`;
  }, 10));

  // ドラッグ終了時のイベント
  document.addEventListener('mouseup', () => {
    if (isDragging && asinDisplay) {
      isDragging = false;
      asinDisplay.style.cursor = 'move';
      asinDisplay.classList.remove('dragging');
    }
  });

  // メッセージリスナー
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "copyCurrentAsin") {
      const asin = detectAsin();
      if (asin) {
        copyToClipboard(asin);
      } else {
        showNotification('現在のページでASINが検出できませんでした。', true);
      }
    } else if (message.type === "copySpecificAsin") {
      copyToClipboard(message.asin);
    }
  });
}

/**
 * ASIN表示ウィンドウにテーマを適用する関数
 * @param {HTMLElement} element - ASIN表示ウィンドウの要素
 * @param {string} theme - 適用するテーマ名
 */
function applyThemeToAsinDisplay(element, theme) {
  if (!element) return;
  
  console.log(`applyThemeToAsinDisplay: テーマ「${theme}」を適用中...`);
  console.log('適用前のクラス:', element.className);
  
  // 既存のテーマクラスを削除
  element.className = element.className.replace(/theme-\w+/g, '').trim();
  
  // 新しいテーマクラスを追加
  if (element.id === 'asin-display') {
    element.classList.add(`theme-${theme}`);
    console.log('適用後のクラス:', element.className);
  }
}

/**
 * ボタンパネルにテーマを適用する関数
 * @param {HTMLElement} element - ボタンパネルの要素
 * @param {string} theme - 適用するテーマ名
 */
function applyThemeToButtonPanel(element, theme) {
  if (!element) return;
  
  // 既存のテーマクラスを削除
  element.className = element.className.replace(/theme-\w+/g, '').trim();
  
  // 新しいテーマクラスを追加
  if (element.id === 'asin-button-panel') {
    element.classList.add(`theme-${theme}`);
    
    // デバッグ用ログ
    console.log(`ボタンパネルにテーマ「${theme}」を適用しました`);
  }
}

/**
 * ストレージからテーマを取得してASIN表示ウィンドウに適用
 */
function updateAsinDisplayTheme() {
  chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
    const settings = data.asinDisplaySettings || { theme: 'classic' };
    if (asinDisplay) {
      applyThemeToAsinDisplay(asinDisplay, settings.theme);
    }
  });
}

/**
 * ストレージからテーマを取得してボタンパネルに適用
 */
function updateButtonPanelTheme() {
  chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
    const settings = data.asinDisplaySettings || { theme: 'classic' };
    if (buttonPanel) {
      applyThemeToButtonPanel(buttonPanel, settings.theme);
    }
  });
}

// 初期化関数
function initialize() {
  initializePanel();
  loadAsinHistory();
  updateAsinDisplay();
  setupEventListeners();
  
  // ストレージ変更リスナーを追加（テーマのリアルタイム更新用）
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.asinDisplaySettings) {
      const newSettings = changes.asinDisplaySettings.newValue;
      if (newSettings) {
        console.log(`ASIN表示設定が変更されました:`, newSettings);
        
        // テーマが変更された場合
        if (newSettings.theme) {
          console.log(`テーマが「${newSettings.theme}」に変更されました`);
          
          if (asinDisplay) {
            applyThemeToAsinDisplay(asinDisplay, newSettings.theme);
            // ASINDisplayの内容を再描画
            updateAsinDisplay();
          }
          if (buttonPanel) {
            applyThemeToButtonPanel(buttonPanel, newSettings.theme);
            
            // ボタンパネルが表示中の場合は、ボタンを再生成してテーマを適用
            if (buttonPanel.style.display === 'flex') {
              const selection = window.getSelection();
              const selectedText = selection?.toString().trim() || '';
              if (selectedText && /^[A-Z0-9]{10}$/i.test(selectedText)) {
                console.log(`表示中のボタンパネルを再生成します: ${selectedText}`);
                updatePanelButtons(selectedText.toUpperCase());
              }
            }
          }
        }
      }
    }
  });
}

// URL変更監視（MutationObserver）
let lastUrl = location.href;
const urlChangeObserver = new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    setTimeout(updateAsinDisplay, 1000);
  }
});

// 初期化実行
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}

// MutationObserverの設定
try {
  urlChangeObserver.observe(document, { subtree: true, childList: true });
} catch (e) {
  console.error('MutationObserverの初期化に失敗しました:', e);
  // フォールバック: 定期的なURL確認
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      updateAsinDisplay();
    }
  }, 2000);
}