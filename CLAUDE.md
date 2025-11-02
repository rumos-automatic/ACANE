# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ACANE V2.5.9 is a Chrome extension designed for Amazon sellers and researchers that enhances ASIN (Amazon Standard Identification Number) handling. The extension automatically detects ASINs on Amazon product pages and provides quick navigation to various e-commerce analytics platforms.

## Key Architecture

### Extension Structure
- **manifest.json**: Chrome Extension Manifest V3 configuration
- **background.js**: Service worker handling storage operations, context menus, and inter-script messaging
- **content.js**: Main content script injected into Amazon pages for ASIN detection, UI creation, and user interactions
- **asin_variation_checker.js**: Specialized script for extracting product variations (child ASINs) from Amazon product pages
- **options.js/html**: Settings page allowing users to customize buttons, themes, and display preferences

### Core Features Implementation
1. **ASIN Detection**: Content script monitors page changes and text selections to identify ASIN patterns (B0XXXXXXX format)
2. **Popup UI**: Creates floating panels near selected text with customizable buttons linking to external services
3. **Child ASIN Extraction**: Analyzes Amazon's product variation data to extract all available SKUs
4. **Theme System**: Supports 12 visual themes with complete styling for all UI components
5. **Storage**: Uses Chrome Storage API to persist user preferences and ASIN history

### Important Technical Details
- Uses Chrome Extension Manifest V3 (service workers instead of background pages)
- Implements drag-and-drop functionality for button reordering in settings
- Handles both Amazon.co.jp and Amazon.com domains
- All UI elements are injected dynamically and styled via content.css
- Supports real-time theme switching across all extension components

## Development Commands

```bash
# Install dependencies (mainly http-server for local testing)
npm install

# Run local server for testing (if needed)
npx http-server

# No build process required - Chrome loads the extension directly
# No linting or testing commands currently configured
```

## Testing the Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" 
3. Click "Load unpacked" and select this directory
4. The extension will be loaded and ready for testing on Amazon pages

## Code Conventions

- All user-facing strings are in Japanese
- ASIN patterns are validated using regex: `/^B0[A-Z0-9]{8}$/`
- Storage keys use prefixes: `button_`, `color_`, `theme_`, etc.
- UI elements use specific class names prefixed with `asin-enhancer-`
- Error handling includes fallback mechanisms for ASIN detection