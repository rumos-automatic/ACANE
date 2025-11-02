/**
 * ASINVariationChecker
 * Amazonの商品ページから子ASIN（バリエーションASIN）を取得するためのロジック
 */

class ASINVariationChecker {
  /**
   * JavaScriptデータからの子ASIN抽出（優先メソッド）
   * @returns {Promise<Array>} 子ASINの情報オブジェクトの配列
   */
  static async extractChildAsinsAdvanced() {
    try {
      // 親ASINの取得
      const parentAsin = this.detectCurrentAsin();
      // 商品タイトルの取得
      const productTitle = document.querySelector('#productTitle')?.textContent?.trim() || '商品タイトル不明';
      // ドメインの取得
      const domain = window.location.hostname;
      
      // JavaScriptオブジェクトの取得
      const jsVariationData = await this.executeJavaScriptForData();
      
      if (!jsVariationData) {
        console.log('JavaScriptからのデータ取得に失敗しました。HTMLから抽出を試みます。');
        // フォールバックメソッドを使用
        return this.extractChildAsinsHtml();
      }
      
      let variationData;
      try {
        variationData = JSON.parse(jsVariationData);
      } catch (e) {
        console.error('JavaScript抽出データの解析に失敗しました:', e);
        return this.extractChildAsinsHtml();
      }
      
      // 子ASIN配列の初期化
      const childAsins = [];
      
      // 1. dimensionToAsinMapを使用して子ASINを抽出
      if ('dimensionToAsinMap' in variationData) {
        const dimensionToAsin = variationData['dimensionToAsinMap'];
        const variationValues = variationData['variationValues'] || {};
        const dimensionValuesData = variationData['dimensionValuesData'] || [[], []];
        const asinToDimension = variationData['asinToDimensionIndexMap'] || {};
        
        // 各バリエーションを処理
        for (const dimensionKey in dimensionToAsin) {
          try {
            const childAsin = dimensionToAsin[dimensionKey];
            
            // サイズと色のインデックスを取得
            const indices = dimensionKey.split('_');
            const sizeIndex = indices.length > 0 ? parseInt(indices[0]) : 0;
            const colorIndex = indices.length > 1 ? parseInt(indices[1]) : 0;
            
            // サイズ名の取得
            let sizeName = "サイズ情報取得エラー";
            if (dimensionValuesData.length > 0 && sizeIndex < dimensionValuesData[0].length) {
              sizeName = dimensionValuesData[0][sizeIndex];
            }
            
            // 色名の取得
            let colorName = "色情報取得エラー";
            if (dimensionValuesData.length > 1 && colorIndex < dimensionValuesData[1].length) {
              colorName = dimensionValuesData[1][colorIndex];
            }
            
            // 選択状態を確認
            const selectedSize = variationData.selectedVariationValues?.size_name ?? -1;
            const selectedColor = variationData.selectedVariationValues?.color_name ?? -1;
            const isSelected = (sizeIndex === selectedSize && colorIndex === selectedColor);
            
            // 子ASIN情報を格納
            const childInfo = {
              parentAsin: parentAsin,
              childAsin: childAsin,
              productTitle: productTitle,
              sizeName: sizeName,
              colorName: colorName,
              isSelected: isSelected,
              dimensionKey: dimensionKey,
              domain: domain,
              imageUrl: ''
            };
            
            childAsins.push(childInfo);
          } catch (e) {
            console.error('子ASIN処理エラー:', e);
            
            // エラーが発生しても最低限の情報を保存
            childAsins.push({
              parentAsin: parentAsin,
              childAsin: dimensionToAsin[dimensionKey],
              productTitle: productTitle,
              sizeName: "取得エラー",
              colorName: "取得エラー",
              isSelected: false,
              dimensionKey: dimensionKey || "不明",
              domain: domain,
              imageUrl: ''
            });
          }
        }
      }
      
      // 2. asinVariationValuesからの抽出（代替方法）
      if (childAsins.length === 0 && 'asinVariationValues' in variationData) {
        const asinVariations = variationData['asinVariationValues'];
        const variationValues = variationData['variationValues'] || {};
        
        for (const childAsin in asinVariations) {
          try {
            const variation = asinVariations[childAsin];
            const sizeIndex = variation.size_name ?? '0';
            const colorIndex = variation.color_name ?? '0';
            
            // サイズ名の取得
            let sizeName = "サイズ情報取得エラー";
            if ('size_name' in variationValues && parseInt(sizeIndex) < variationValues.size_name.length) {
              sizeName = variationValues.size_name[parseInt(sizeIndex)];
            }
            
            // 色名の取得
            let colorName = "色情報取得エラー";
            if ('color_name' in variationValues && parseInt(colorIndex) < variationValues.color_name.length) {
              colorName = variationValues.color_name[parseInt(colorIndex)];
            }
            
            // 選択状態を確認
            const selectedSize = variationData.selectedVariationValues?.size_name ?? -1;
            const selectedColor = variationData.selectedVariationValues?.color_name ?? -1;
            const isSelected = (parseInt(sizeIndex) === selectedSize && parseInt(colorIndex) === selectedColor);
            
            // 子ASIN情報を格納
            const childInfo = {
              parentAsin: parentAsin,
              childAsin: childAsin,
              productTitle: productTitle,
              sizeName: sizeName,
              colorName: colorName,
              isSelected: isSelected,
              dimensionKey: `${sizeIndex}_${colorIndex}`,
              domain: domain,
              imageUrl: ''
            };
            
            childAsins.push(childInfo);
          } catch (e) {
            console.error('asinVariationValues処理エラー:', e);
            
            // エラー時も最低限の情報を保存
            childAsins.push({
              parentAsin: parentAsin,
              childAsin: childAsin,
              productTitle: productTitle,
              sizeName: "取得エラー",
              colorName: "取得エラー",
              isSelected: false,
              dimensionKey: "不明",
              domain: domain,
              imageUrl: ''
            });
          }
        }
      }
      
      // 3. 画像URLの取得
      try {
        const imageMap = {};
        const imageElements = document.querySelectorAll("img.imgSwatch");
        
        for (const img of imageElements) {
          const alt = img.getAttribute("alt");
          const src = img.getAttribute("src");
          if (alt && src) {
            imageMap[alt] = src;
          }
        }
        
        // 子ASINに画像URLを追加
        for (const child of childAsins) {
          try {
            const color = child.colorName || "";
            if (color in imageMap) {
              child.imageUrl = imageMap[color];
            } else {
              // 色名が一致しない場合、製品の主画像を使用
              try {
                const mainImage = document.getElementById("landingImage");
                child.imageUrl = mainImage?.getAttribute("src") || "";
              } catch (e) {
                child.imageUrl = "";
              }
            }
          } catch (e) {
            child.imageUrl = "";
          }
        }
      } catch (e) {
        console.error('画像URL取得エラー:', e);
      }
      
      return childAsins.length > 0 ? childAsins : this.extractChildAsinsHtml();
    } catch (e) {
      console.error('子ASIN抽出エラー:', e);
      return this.extractChildAsinsHtml();
    }
  }
  
  /**
   * JavaScriptオブジェクトをページから取得
   * @returns {Promise<string>} JSONデータ
   */
  static async executeJavaScriptForData() {
    return new Promise((resolve) => {
      try {
        // 1. window上のオブジェクトから直接取得を試みる（優先）
        if (window.dimensionValuesDisplayData || window.dimensionToAsinMap) {
          try {
            const variationData = {
              dimensionValuesDisplayData: window.dimensionValuesDisplayData || {},
              dimensionToAsinMap: window.dimensionToAsinMap || {},
              asinToDimensionIndexMap: window.asinToDimensionIndexMap || {},
              variationValues: window.variationValues || {},
              dimensionValuesData: window.dimensionValuesData || [],
              selectedVariationValues: window.selectedVariationValues || {},
              asinVariationValues: window.asinVariationValues || {}
            };
            
            console.log('windowオブジェクトからデータを取得しました');
            return resolve(JSON.stringify(variationData));
          } catch (e) {
            console.error('windowオブジェクトのシリアライズエラー:', e);
          }
        }
        
        // 2. スクリプトタグから正規表現で抽出
        const scripts = document.querySelectorAll('script');
        for (const script of scripts) {
          const content = script.textContent || '';
          
          // dimensionToAsinMapを含むスクリプトを探す
          if (content.includes('dimensionToAsinMap')) {
            try {
              // 複数のパターンで抽出を試みる
              const patterns = [
                /dimensionToAsinMap"\s*:\s*({[^}]+})/,
                /"dimensionToAsinMap"\s*:\s*({[^}]+})/,
                /'dimensionToAsinMap'\s*:\s*({[^}]+})/
              ];
              
              let dimensionToAsinMap = null;
              for (const pattern of patterns) {
                const match = content.match(pattern);
                if (match && match[1]) {
                  try {
                    // JSON形式に修正
                    let jsonStr = match[1]
                      .replace(/'/g, '"')
                      .replace(/(\w+)\s*:/g, '"$1":')
                      .replace(/""/g, '"');
                    dimensionToAsinMap = JSON.parse(jsonStr);
                    break;
                  } catch (e) {
                    continue;
                  }
                }
              }
              
              // dimensionValuesDataを抽出
              let dimensionValuesData = [[], []];
              const valuesMatch = content.match(/dimensionValuesData"\s*:\s*(\[\[.*?\]\])/s);
              if (valuesMatch && valuesMatch[1]) {
                try {
                  dimensionValuesData = JSON.parse(valuesMatch[1]);
                } catch (e) {
                  console.error('dimensionValuesData解析エラー:', e);
                }
              }
              
              if (dimensionToAsinMap) {
                const variationData = {
                  dimensionToAsinMap: dimensionToAsinMap,
                  dimensionValuesData: dimensionValuesData,
                  variationValues: {},
                  selectedVariationValues: {},
                  asinVariationValues: {}
                };
                
                console.log('スクリプトタグからデータを抽出しました');
                return resolve(JSON.stringify(variationData));
              }
            } catch (e) {
              console.error('スクリプト解析エラー:', e);
            }
          }
        }
        
        // 3. TwisterDataを試す
        if (window.TwisterData) {
          try {
            return resolve(JSON.stringify(window.TwisterData));
          } catch (e) {
            console.error('TwisterDataシリアライズエラー:', e);
          }
        }
        
        resolve(null);
      } catch (e) {
        console.error("JavaScript実行エラー:", e);
        resolve(null);
      }
    });
  }
  
  /**
   * HTMLからの子ASIN抽出（フォールバックメソッド）
   * @returns {Array} 子ASINの情報オブジェクトの配列
   */
  static extractChildAsinsHtml() {
    try {
      const parentAsin = this.detectCurrentAsin();
      const productTitle = document.querySelector('#productTitle')?.textContent?.trim() || '商品タイトル不明';
      const domain = window.location.hostname;
      const childAsins = [];
      
      // 1. Twister機能要素からの抽出
      const twisterDivs = document.querySelectorAll("[id$='twister_feature_div']");
      
      if (twisterDivs.length === 0) {
        return [];
      }
      
      // 選択中のサイズがあれば取得
      let currentSize = "N/A";
      try {
        const sizeElement = document.getElementById("inline-twister-expanded-dimension-text-size_name");
        if (sizeElement) {
          currentSize = sizeElement.textContent.trim();
        }
      } catch (e) {
        console.error('サイズ要素取得エラー:', e);
      }
      
      // 全てのバリエーションli要素を検索
      const variationLis = document.querySelectorAll("li[data-asin]");
      
      for (const li of variationLis) {
        try {
          const asin = li.getAttribute("data-asin");
          const isSelected = li.getAttribute("data-initiallySelected") === "true";
          
          // 色名と画像を検索
          let colorName = "不明";
          let imageUrl = "";
          try {
            const imgElement = li.querySelector("img.swatch-image");
            if (imgElement) {
              colorName = imgElement.getAttribute("alt") || "不明";
              imageUrl = imgElement.getAttribute("src") || "";
            }
          } catch (e) {
            console.error('画像要素取得エラー:', e);
          }
          
          const childInfo = {
            parentAsin: parentAsin,
            childAsin: asin,
            productTitle: productTitle,
            sizeName: currentSize,
            colorName: colorName,
            isSelected: isSelected,
            imageUrl: imageUrl,
            domain: domain
          };
          
          childAsins.push(childInfo);
        } catch (e) {
          console.error('変更要素処理エラー:', e);
          // エラー時は最低限の情報を保存
        }
      }
      
      // 2. ドロップダウンリストからの抽出（改善版）
      try {
        // サイズと色のドロップダウンを個別に処理
        const sizeDropdowns = document.querySelectorAll("select[name*='size']");
        const colorDropdowns = document.querySelectorAll("select[name*='color']");
        
        // サイズ情報を収集
        const sizeMap = new Map();
        for (const dropdown of sizeDropdowns) {
          const options = dropdown.querySelectorAll("option");
          for (const option of options) {
            const value = option.getAttribute("value") || "";
            const text = option.textContent.trim();
            
            // dp:で始まる値からASINとインデックスを抽出
            if (value.startsWith("dp:")) {
              const parts = value.substring(3).split(",");
              if (parts.length >= 2) {
                const asin = parts[0];
                const indices = parts.slice(1).map(p => p.split(":"));
                for (const [key, val] of indices) {
                  if (key === "size_name") {
                    sizeMap.set(`${asin}_${val}`, text);
                  }
                }
              }
            }
          }
        }
        
        // 色情報を収集
        const colorMap = new Map();
        for (const dropdown of colorDropdowns) {
          const options = dropdown.querySelectorAll("option");
          for (const option of options) {
            const value = option.getAttribute("value") || "";
            const text = option.textContent.trim();
            
            if (value.startsWith("dp:")) {
              const parts = value.substring(3).split(",");
              if (parts.length >= 2) {
                const asin = parts[0];
                const indices = parts.slice(1).map(p => p.split(":"));
                for (const [key, val] of indices) {
                  if (key === "color_name") {
                    colorMap.set(`${asin}_${val}`, text);
                  }
                }
              }
            }
          }
        }
        
        // ドロップダウンから取得したASINを処理
        const processedAsins = new Set(childAsins.map(c => c.childAsin));
        
        for (const dropdown of [...sizeDropdowns, ...colorDropdowns]) {
          const options = dropdown.querySelectorAll("option");
          
          for (const option of options) {
            try {
              const value = option.getAttribute("value") || "";
              
              // dp:形式の値を解析
              if (value.startsWith("dp:")) {
                const parts = value.substring(3).split(",");
                if (parts.length >= 1) {
                  const asin = parts[0];
                  
                  // 既存のリストに存在しない場合のみ追加
                  if (!processedAsins.has(asin) && /^[A-Z0-9]{10}$/i.test(asin)) {
                    let sizeName = "不明";
                    let colorName = "不明";
                    
                    // インデックス情報から名前を取得
                    if (parts.length >= 2) {
                      const indices = parts.slice(1).map(p => p.split(":"));
                      for (const [key, val] of indices) {
                        const sizeKey = `${asin}_${val}`;
                        const colorKey = `${asin}_${val}`;
                        
                        if (key === "size_name" && sizeMap.has(sizeKey)) {
                          sizeName = sizeMap.get(sizeKey);
                        } else if (key === "color_name" && colorMap.has(colorKey)) {
                          colorName = colorMap.get(colorKey);
                        }
                      }
                    }
                    
                    const childInfo = {
                      parentAsin: parentAsin,
                      childAsin: asin,
                      productTitle: productTitle,
                      sizeName: sizeName,
                      colorName: colorName,
                      isSelected: option.selected,
                      imageUrl: "",
                      domain: domain
                    };
                    
                    childAsins.push(childInfo);
                    processedAsins.add(asin);
                  }
                }
              }
            } catch (e) {
              console.error('ドロップダウンオプション処理エラー:', e);
            }
          }
        }
      } catch (e) {
        console.error('ドロップダウン処理エラー:', e);
      }
      
      return childAsins;
    } catch (e) {
      console.error('HTML抽出エラー:', e);
      return [];
    }
  }
  
  /**
   * 現在のASINを検出
   * @returns {string|null} ASIN文字列またはnull
   */
  static detectCurrentAsin() {
    // URLからの検出
    const urlMatch = window.location.href.match(/\/(?:dp|gp\/product|exec\/obidos\/asin)\/([A-Z0-9]{10})(?:\/|\?|$)/i);
    if (urlMatch) {
      return urlMatch[1].toUpperCase();
    }
    
    // data-asin属性からの検出
    const dataAsinElements = document.querySelectorAll('[data-asin]');
    for (const element of dataAsinElements) {
      const potentialAsin = element.getAttribute('data-asin');
      if (potentialAsin && /^[A-Z0-9]{10}$/i.test(potentialAsin)) {
        return potentialAsin.toUpperCase();
      }
    }
    
    // XPath検索でのASIN検出
    try {
      const textNodes = document.evaluate(
        "//text()[contains(., 'ASIN:')]", document, null, 
        XPathResult.UNORDERED_NODE_SNAPSHOT_TYPE, null
      );
      
      for (let i = 0; i < textNodes.snapshotLength; i++) {
        const text = textNodes.snapshotItem(i).textContent;
        const match = text.match(/ASIN:\s*([A-Z0-9]{10})/i);
        if (match) {
          return match[1].toUpperCase();
        }
      }
    } catch (e) {
      console.error('XPath検索エラー:', e);
    }
    
    return null;
  }
  
  /**
   * 子ASINの取得を実行し、結果を返す
   * @returns {Promise<Array>} 子ASINの情報オブジェクトの配列
   */
  static async getChildAsins() {
    const isAmazonPage = /amazon\.(co\.jp|com)/i.test(window.location.hostname);
    if (!isAmazonPage) {
      return { success: false, error: 'This is not an Amazon product page.' };
    }
    
    try {
      const childAsins = await this.extractChildAsinsAdvanced();
      return { 
        success: true, 
        data: childAsins
      };
    } catch (e) {
      console.error('子ASIN取得エラー:', e);
      return { 
        success: false, 
        error: e.message || 'Unknown error occurred'
      };
    }
  }
  
  /**
   * 子ASINの一覧を文字列に変換（親ASINと子ASINのみ、1列表示）
   * @param {Array} childAsins 子ASINの情報オブジェクトの配列
   * @returns {string} フォーマットされた文字列
   */
  static formatChildAsinsAsTsv(childAsins) {
    if (!childAsins || childAsins.length === 0) {
      return 'No variations found.';
    }
    
    // ASINを配列に格納
    const asinList = [];
    
    // 親ASINを最初に追加（先頭の親ASINを使用）
    const parentAsin = childAsins[0].parentAsin || '';
    asinList.push(parentAsin);
    
    // 子ASIN一覧を追加
    for (const child of childAsins) {
      if (child.childAsin && child.childAsin !== parentAsin) {
        asinList.push(child.childAsin);
      }
    }
    
    // 改行で結合（最後の改行は含まない）
    return asinList.join('\n');
  }
  
  /**
   * 結果を表示するダイアログを作成
   * @param {Array} childAsins 子ASINの情報オブジェクトの配列
   */
  static showResultDialog(childAsins) {
    // 既存のダイアログを削除
    const existingDialog = document.getElementById('asin-variation-dialog');
    if (existingDialog) {
      existingDialog.remove();
    }
    

    
    const dialog = document.createElement('div');
    dialog.id = 'asin-variation-dialog';
    dialog.className = 'child-asin-dialog'; // テーマ用クラスを追加
    dialog.style.position = 'fixed';
    dialog.style.top = '50%';
    dialog.style.left = '50%';
    dialog.style.transform = 'translate(-50%, -50%)';
    dialog.style.backgroundColor = '#ffffff';
    dialog.style.padding = '0'; // パディングを削除してヘッダーとコンテンツを分離
    dialog.style.boxShadow = '0 0 10px rgba(0, 0, 0, 0.3)';
    dialog.style.zIndex = '999999';
    dialog.style.maxWidth = '90%';
    dialog.style.maxHeight = '90vh';
    dialog.style.overflow = 'hidden'; // ダイアログ全体のスクロールを無効化
    dialog.style.borderRadius = '8px';
    dialog.style.fontFamily = 'Arial, sans-serif';
    dialog.style.display = 'flex';
    dialog.style.flexDirection = 'column';
    
    // テーマを適用
    this.applyThemeToDialog(dialog);
    
    // 固定ヘッダー
    const header = document.createElement('div');
    header.className = 'dialog-header'; // テーマ適用のためのクラス
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';
    header.style.padding = '20px';
    header.style.borderBottom = '1px solid #eee';
    // backgroundColor を削除してCSSテーマが適用されるようにする
    header.style.position = 'sticky';
    header.style.top = '0';
    header.style.zIndex = '10';
    
    const titleContainer = document.createElement('div');
    titleContainer.style.display = 'flex';
    titleContainer.style.alignItems = 'center';
    titleContainer.style.gap = '10px';
    
    const title = document.createElement('h3');
    title.textContent = '子ASIN一覧';
    title.style.margin = '0';
    title.style.fontSize = '18px';
    titleContainer.appendChild(title);
    
    // 件数表示
    const countBadge = document.createElement('span');
    countBadge.textContent = `(${childAsins ? childAsins.length : 0}件)`;
    countBadge.style.fontSize = '14px';
    countBadge.style.color = '#666';
    countBadge.style.backgroundColor = '#f0f0f0';
    countBadge.style.padding = '2px 8px';
    countBadge.style.borderRadius = '12px';
    titleContainer.appendChild(countBadge);
    
    header.appendChild(titleContainer);
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '×';
    closeBtn.className = 'close-btn'; // クラス名を追加
    closeBtn.style.border = 'none';
    closeBtn.style.background = 'none';
    closeBtn.style.fontSize = '20px';
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.padding = '0 5px';
    closeBtn.onclick = () => dialog.remove();
    header.appendChild(closeBtn);
    
    dialog.appendChild(header);
    
    // スクロール可能なコンテンツエリア
    const contentArea = document.createElement('div');
    contentArea.style.padding = '20px';
    contentArea.style.overflow = 'auto';
    contentArea.style.flex = '1';
    
    // 子ASINがない場合
    if (!childAsins || childAsins.length === 0) {
      const noData = document.createElement('p');
      noData.textContent = 'バリエーションが見つかりませんでした。';
      contentArea.appendChild(noData);
    } else {
      // 結果テーブル
      const table = document.createElement('table');
      table.style.width = '100%';
      table.style.borderCollapse = 'collapse';
      table.style.marginBottom = '15px';
      
      // ヘッダー行を削除して、よりシンプルな表示に
      
      // テーブルボディ
      const tbody = document.createElement('tbody');
      
      childAsins.forEach((child, index) => {
        const row = document.createElement('tr');
        if (index % 2 === 0) {
          row.style.backgroundColor = '#f9f9f9';
        }
        
        // 最初の行に上端ボーダーを追加（ヘッダーがないため）
        if (index === 0) {
          row.style.borderTop = '2px solid #ddd';
        }
        
        // 親ASIN列を削除
        
        // 子ASIN
        const childCell = document.createElement('td');
        childCell.textContent = child.childAsin || '不明';
        childCell.style.padding = '8px';
        childCell.style.borderBottom = '1px solid #ddd';
        row.appendChild(childCell);
        
        // 選択状態列を削除（この部分を完全に削除）
        
        // アクションボタン（コピーのみ）
        const actionCell = document.createElement('td');
        actionCell.style.padding = '8px';
        actionCell.style.borderBottom = '1px solid #ddd';
        
        // コピーボタン
        const copyBtn = document.createElement('button');
        copyBtn.textContent = 'コピー';
        copyBtn.className = 'copy-btn'; // クラス名を追加
        copyBtn.style.padding = '4px 8px';
        copyBtn.style.border = '1px solid #ddd';
        copyBtn.style.borderRadius = '4px';
        copyBtn.style.backgroundColor = '#f0f0f0';
        copyBtn.style.cursor = 'pointer';
        copyBtn.onclick = () => {
          navigator.clipboard.writeText(child.childAsin).then(() => {
            // 既存の通知システムを使用
            window.showNotification(`${child.childAsin} をコピーしました！`);
          });
        };
        actionCell.appendChild(copyBtn);
        
        row.appendChild(actionCell);
        tbody.appendChild(row);
      });
      
      table.appendChild(tbody);
      contentArea.appendChild(table);
    }
    
    dialog.appendChild(contentArea);
    
    // 固定フッター（子ASINがある場合のみ表示）
    if (childAsins && childAsins.length > 0) {
      const footer = document.createElement('div');
      footer.className = 'dialog-footer'; // テーマ適用のためのクラス
      footer.style.display = 'flex';
      footer.style.justifyContent = 'space-between';
      footer.style.padding = '20px';
      footer.style.borderTop = '1px solid #eee';
      // backgroundColor を削除してCSSテーマが適用されるようにする
      footer.style.position = 'sticky';
      footer.style.bottom = '0';
      footer.style.zIndex = '10';
      
      // コピーボタン
      const copyAllBtn = document.createElement('button');
      copyAllBtn.textContent = 'ASINを全てコピー';
      copyAllBtn.className = 'action-btn primary'; // クラス名を追加
      copyAllBtn.style.padding = '8px 16px';
      copyAllBtn.style.backgroundColor = '#4CAF50';
      copyAllBtn.style.color = 'white';
      copyAllBtn.style.border = 'none';
      copyAllBtn.style.borderRadius = '4px';
      copyAllBtn.style.cursor = 'pointer';
      copyAllBtn.onclick = () => {
        const tsv = this.formatChildAsinsAsTsv(childAsins);
        navigator.clipboard.writeText(tsv).then(() => {
          // 既存の通知システムを使用
          window.showNotification('ASINを全てコピーしました！');
        });
      };
      footer.appendChild(copyAllBtn);
      
      // 閉じるボタン
      const closeButton = document.createElement('button');
      closeButton.textContent = '閉じる';
      closeButton.className = 'action-btn secondary'; // クラス名を追加
      closeButton.style.padding = '8px 16px';
      closeButton.style.backgroundColor = '#f44336';
      closeButton.style.color = 'white';
      closeButton.style.border = 'none';
      closeButton.style.borderRadius = '4px';
      closeButton.style.cursor = 'pointer';
      closeButton.onclick = () => dialog.remove();
      footer.appendChild(closeButton);
      
      dialog.appendChild(footer);
    }
    
    // ダイアログをドキュメントに追加
    document.body.appendChild(dialog);
    
    // ドラッグ機能の追加
    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    
    header.style.cursor = 'move';
    header.addEventListener('mousedown', (e) => {
      // クローズボタンをクリックした場合はドラッグを開始しない
      if (e.target === closeBtn) {
        return;
      }
      isDragging = true;
      const rect = dialog.getBoundingClientRect();
      dragOffsetX = e.clientX - rect.left;
      dragOffsetY = e.clientY - rect.top;
      e.preventDefault();
    });
    
    document.addEventListener('mousemove', (e) => {
      if (isDragging) {
        dialog.style.left = (e.clientX - dragOffsetX) + 'px';
        dialog.style.top = (e.clientY - dragOffsetY) + 'px';
        dialog.style.transform = 'none';
        e.preventDefault();
      }
    });
    
    document.addEventListener('mouseup', () => {
      isDragging = false;
    });
  }
  
  /**
   * ダイアログにテーマを適用する関数
   * @param {HTMLElement} dialog - ダイアログ要素
   */
  static applyThemeToDialog(dialog) {
    // ストレージからテーマ設定を取得
    chrome.storage.sync.get(['asinDisplaySettings'], (data) => {
      const settings = data.asinDisplaySettings || { theme: 'classic' };
      const theme = settings.theme || 'classic';
      
      // 既存のテーマクラスを削除
      dialog.className = dialog.className.replace(/theme-\w+/g, '').trim();
      
      // 新しいテーマクラスを追加
      dialog.classList.add('child-asin-dialog', `theme-${theme}`);
      
      // デバッグ用ログ
      console.log(`子ASINダイアログにテーマ「${theme}」を適用しました`);
    });
  }
  
  /**
   * 右クリックメニューからの呼び出し用
   */
  static async handleContextMenuRequest() {
    try {
      const result = await this.getChildAsins();
      if (result.success) {
        this.showResultDialog(result.data);
      } else {
        // エラー通知
        window.showNotification('子ASIN取得エラー: ' + (result.error || '不明なエラー'), true);
      }
    } catch (e) {
      console.error('子ASIN取得エラー:', e);
      alert('子ASINの取得中にエラーが発生しました: ' + e.message);
    }
  }
  
  /**
   * テーマを即座更新する関数（設定ページから呼び出される）
   * @param {string} theme - 適用するテーマ名
   */
  static updateDialogTheme(theme) {
    const dialog = document.getElementById('asin-variation-dialog');
    if (dialog) {
      // 既存のテーマクラスを削除
      dialog.className = dialog.className.replace(/theme-\w+/g, '').trim();
      
      // 新しいテーマクラスを追加
      dialog.classList.add('child-asin-dialog', `theme-${theme}`);
    }
  }
}

// 外部からアクセスできるようにグローバルに公開
window.ASINVariationChecker = ASINVariationChecker;

// content.jsの通知関数を使用
// 既存のshowNotificationがあればそれを使用し、なければ独自に定義
if (typeof window.showNotification !== 'function') {
  window.showNotification = function(message, isError = false) {
    const notification = document.createElement('div');
    notification.className = `copy-notification ${isError ? 'error' : ''}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => notification.classList.add('show'), 10);
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 2000);
  };
}

// メッセージリスナーの追加
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getChildAsins") {
    ASINVariationChecker.handleContextMenuRequest();
  }
});