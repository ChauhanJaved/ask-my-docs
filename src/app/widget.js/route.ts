import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const reqOrigin = new URL(request.url).origin;
  const logPrefix = JSON.stringify(`[${siteConfig.name}]`);

  const script = `(function() {
  try {
    var currentScript = document.currentScript;
    var widgetId = null;
    var baseUrl = ${JSON.stringify(reqOrigin)};

    if (currentScript) {
      widgetId = currentScript.getAttribute('data-widget-id');
      if (currentScript.src) {
        try {
          var parsedSrc = new URL(currentScript.src);
          baseUrl = parsedSrc.origin;
          if (!widgetId) {
            widgetId = parsedSrc.searchParams.get('id') || parsedSrc.searchParams.get('widgetId');
          }
        } catch (e) {}
      }
    }

    if (!widgetId) {
      var fallbackScripts = document.querySelectorAll('script[data-widget-id]');
      if (fallbackScripts.length > 0) {
        var lastScript = fallbackScripts[fallbackScripts.length - 1];
        widgetId = lastScript.getAttribute('data-widget-id');
        if (lastScript.src) {
          try {
            baseUrl = new URL(lastScript.src).origin;
          } catch (e) {}
        }
      }
    }

    if (!widgetId) {
      console.warn(${logPrefix} + ' Missing data-widget-id attribute on widget script.');
      return;
    }

    window.__FTCHAT_WIDGETS__ = window.__FTCHAT_WIDGETS__ || {};
    if (window.__FTCHAT_WIDGETS__[widgetId]) {
      return;
    }
    window.__FTCHAT_WIDGETS__[widgetId] = true;

    function initWidget(config) {
      if (!config || !config.isActive) return;

      var isLeft = config.position === 'bottom-left';
      var primaryColor = config.primaryColor || '#6366f1';
      var isOpen = false;
      var iframeLoaded = false;

      var host = document.createElement('div');
      host.id = 'ftchat-widget-host-' + widgetId;
      host.style.cssText = 'position:fixed;bottom:0;' + (isLeft ? 'left:0;' : 'right:0;') + 'z-index:2147483647;width:0;height:0;overflow:visible;';

      var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;

      var styleEl = document.createElement('style');
      styleEl.textContent = [
        ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
        '.ftchat-launcher {',
        '  position: fixed;',
        '  bottom: 20px;',
        '  ' + (isLeft ? 'left: 20px;' : 'right: 20px;'),
        '  width: 56px;',
        '  height: 56px;',
        '  border-radius: 9999px;',
        '  border: none;',
        '  cursor: pointer;',
        '  display: flex;',
        '  align-items: center;',
        '  justify-content: center;',
        '  color: #ffffff;',
        '  background: ' + primaryColor + ';',
        '  box-shadow: 0 10px 25px -5px rgba(0,0,0,0.25), 0 4px 10px -2px rgba(0,0,0,0.12);',
        '  transition: transform 0.2s cubic-bezier(0.16,1,0.3,1), box-shadow 0.2s ease;',
        '  z-index: 2147483647;',
        '}',
        '.ftchat-launcher:hover { transform: scale(1.06); box-shadow: 0 14px 30px -5px rgba(0,0,0,0.3); }',
        '.ftchat-launcher:active { transform: scale(0.96); }',
        '.ftchat-panel {',
        '  position: fixed;',
        '  bottom: 88px;',
        '  ' + (isLeft ? 'left: 20px;' : 'right: 20px;'),
        '  width: 380px;',
        '  max-width: calc(100vw - 24px);',
        '  height: 580px;',
        '  max-height: calc(100vh - 108px);',
        '  border-radius: 16px;',
        '  overflow: hidden;',
        '  box-shadow: 0 20px 50px -12px rgba(0,0,0,0.28), 0 0 0 1px rgba(0,0,0,0.08);',
        '  background: ' + (config.theme === 'dark' ? '#0a0a0a' : '#ffffff') + ';',
        '  opacity: 0;',
        '  transform: translateY(12px) scale(0.97);',
        '  pointer-events: none;',
        '  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.16,1,0.3,1);',
        '  z-index: 2147483647;',
        '}',
        '.ftchat-panel.open {',
        '  opacity: 1;',
        '  transform: translateY(0) scale(1);',
        '  pointer-events: auto;',
        '}',
        '.ftchat-iframe {',
        '  width: 100%;',
        '  height: 100%;',
        '  border: none;',
        '  display: block;',
        '}',
        '@media (max-width: 480px) {',
        '  .ftchat-panel {',
        '    bottom: 82px;',
        '    ' + (isLeft ? 'left: 12px;' : 'right: 12px;'),
        '    width: calc(100vw - 24px);',
        '    height: calc(100vh - 100px);',
        '    max-height: calc(100vh - 100px);',
        '  }',
        '  .ftchat-launcher { bottom: 16px; ' + (isLeft ? 'left: 16px;' : 'right: 16px;') + ' }',
        '}'
      ].join('\\n');

      var panel = document.createElement('div');
      panel.className = 'ftchat-panel';
      panel.setAttribute('aria-hidden', 'true');

      var iframe = document.createElement('iframe');
      iframe.className = 'ftchat-iframe';
      iframe.title = config.botName || 'AI Support Chat';
      iframe.setAttribute('allow', 'clipboard-write');
      panel.appendChild(iframe);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ftchat-launcher';
      btn.setAttribute('aria-label', 'Open ' + (config.botName || 'chat'));
      btn.setAttribute('aria-expanded', 'false');

      var chatIconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
      var closeIconSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
      btn.innerHTML = chatIconSvg;

      function setOpen(nextOpen) {
        isOpen = Boolean(nextOpen);
        if (isOpen && !iframeLoaded) {
          iframe.src = baseUrl + '/widget/' + encodeURIComponent(widgetId);
          iframeLoaded = true;
        }
        if (isOpen) {
          panel.classList.add('open');
          panel.setAttribute('aria-hidden', 'false');
          btn.setAttribute('aria-expanded', 'true');
          btn.setAttribute('aria-label', 'Close chat');
          btn.innerHTML = closeIconSvg;
        } else {
          panel.classList.remove('open');
          panel.setAttribute('aria-hidden', 'true');
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', 'Open ' + (config.botName || 'chat'));
          btn.innerHTML = chatIconSvg;
        }
      }

      btn.addEventListener('click', function() {
        setOpen(!isOpen);
      });

      window.addEventListener('message', function(event) {
        if (event.origin !== baseUrl) return;
        if (!event.data || typeof event.data !== 'object') return;
        if (event.data.type === 'ftchat:close' && (!event.data.widgetId || event.data.widgetId === widgetId)) {
          setOpen(false);
        }
      });

      shadow.appendChild(styleEl);
      shadow.appendChild(panel);
      shadow.appendChild(btn);

      function mount() {
        if (!document.body) return;
        document.body.appendChild(host);
      }

      if (document.body) {
        mount();
      } else {
        document.addEventListener('DOMContentLoaded', mount);
      }

      window.FTChatWidget = {
        open: function() { setOpen(true); },
        close: function() { setOpen(false); },
        toggle: function() { setOpen(!isOpen); }
      };
    }

    fetch(baseUrl + '/api/widget/' + encodeURIComponent(widgetId) + '/config')
      .then(function(res) {
        if (!res.ok) throw new Error('Widget config unavailable (' + res.status + ')');
        return res.json();
      })
      .then(function(data) {
        if (data && data.widget) {
          initWidget(data.widget);
        }
      })
      .catch(function(err) {
        console.warn(${logPrefix} + ' Failed to initialize widget:', err && err.message ? err.message : err);
      });
  } catch (err) {
    console.warn(${logPrefix} + ' Loader error:', err);
  }
})();
`;

  return new NextResponse(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=60",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
